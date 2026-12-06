use crate::dictionary::Dictionary;
use crate::grid::Grid;
use crate::index::Index;
use std::collections::BTreeSet;
use std::time::Instant;

struct SolverStep {
    pub index: Index,
    pub input_slots: Vec<usize>, // Vector of slot indices to pull as input.
    pub output_slots: Vec<usize>, // Vector of slot indices to put output in.
}

struct SolverState {
    result: Vec<char>,
    words: Vec<usize>,
}

impl SolverState {
    pub fn new(grid: &Grid) -> SolverState {
        let result = vec![' '; grid.slots];
        let words = vec![0; grid.num_words()];

        SolverState { result, words }
    }
}

fn generate_solver_steps(grid: &Grid, dict: &Dictionary) -> Vec<SolverStep> {
    let mut solver_steps: Vec<SolverStep> = Vec::with_capacity(grid.num_words());

    // Word index -> number of constraints on this word.
    let mut constraints = vec![0; grid.num_words()];

    // Set of word indices that do not yet have steps associated with them.
    let mut remaining_words: BTreeSet<usize> = (0..grid.num_words()).collect();

    // Slots which are considered decided by the current point in the solving order.
    let mut known_slots: BTreeSet<usize> = BTreeSet::new();

    while !remaining_words.is_empty() {
        let max_idx: usize = *remaining_words
            .iter()
            .max_by_key(|i| {
                (constraints[**i], grid.words[**i].len()) // Find max first by number of constraints, then length.
            })
            .unwrap();

        remaining_words.remove(&max_idx);

        let mut known_letters = Vec::new();
        let mut input_slots: Vec<usize> = Vec::new();
        let mut output_slots: Vec<usize> = Vec::new();
        for (i, slot_id) in grid.words[max_idx].iter().enumerate() {
            if known_slots.contains(slot_id) {
                known_letters.push(i);
                input_slots.push(*slot_id);
            } else {
                known_slots.insert(*slot_id);
                output_slots.push(*slot_id);
            }

            for word_id in &grid.slot_to_words[*slot_id] {
                constraints[*word_id] += 1;
            }
        }

        let index = Index::new(known_letters, grid.words[max_idx].len(), dict);
        solver_steps.push(SolverStep {
            index,
            input_slots,
            output_slots,
        })
    }

    solver_steps
}

fn solve_step(
    state: &mut SolverState,
    steps: &[SolverStep],
    step: usize,
    distinct: bool,
    deadline: Instant,
    timed_out: &mut bool,
    required: &[usize],
) -> bool {
    if Instant::now() >= deadline {
        *timed_out = true;
        return false;
    }
    let missing = required
        .iter()
        .filter(|id| !state.words[..step].contains(id))
        .count();
    if missing > steps.len() - step {
        return false;
    }
    if step >= steps.len() {
        missing == 0
    } else {
        let SolverStep {
            index,
            input_slots,
            output_slots,
        } = &steps[step];

        let known_letters: Vec<char> = input_slots.iter().map(|j| state.result[*j]).collect();

        for (wi, attempt) in index.get(&known_letters) {
            if Instant::now() >= deadline {
                *timed_out = true;
                return false;
            }
            if distinct && state.words[0..step].contains(wi) {
                continue;
            }
            state.words[step] = *wi;

            for (out_slot, att) in output_slots.iter().zip(attempt) {
                state.result[*out_slot] = *att;
            }

            if solve_step(
                state,
                steps,
                step + 1,
                distinct,
                deadline,
                timed_out,
                required,
            ) {
                return true;
            }
            if *timed_out {
                return false;
            }
        }

        false
    }
}

// Required answers are global constraints: branch on their possible placements
// as well as ordinary slot domains, propagating crossings after every choice.
fn solve_required(
    grid: &Grid,
    dict: &Dictionary,
    distinct: bool,
    deadline: Instant,
    required: &[usize],
) -> (Option<Vec<char>>, bool) {
    let words = &dict.words[&grid.words[0].len()];
    let domains = vec![(0..words.len()).collect::<Vec<_>>(); grid.num_words()];
    fn search(
        grid: &Grid,
        words: &[Vec<char>],
        mut domains: Vec<Vec<usize>>,
        distinct: bool,
        deadline: Instant,
        required: &[usize],
    ) -> (Option<Vec<char>>, bool) {
        if Instant::now() >= deadline {
            return (None, true);
        }
        loop {
            let mut changed = false;
            for a in 0..domains.len() {
                if domains[a].is_empty() {
                    return (None, false);
                }
                for b in 0..domains.len() {
                    if a == b {
                        continue;
                    }
                    let crossings: Vec<_> = grid.words[a]
                        .iter()
                        .enumerate()
                        .flat_map(|(i, c)| {
                            grid.words[b]
                                .iter()
                                .enumerate()
                                .filter_map(move |(j, d)| (c == d).then_some((i, j)))
                        })
                        .collect();
                    if crossings.is_empty() && !(distinct && domains[b].len() == 1) {
                        continue;
                    }
                    let allowed: Vec<_> = domains[a]
                        .iter()
                        .copied()
                        .filter(|x| {
                            domains[b].iter().any(|y| {
                                (!distinct || x != y)
                                    && crossings
                                        .iter()
                                        .all(|(i, j)| words[*x][*i] == words[*y][*j])
                            })
                        })
                        .collect();
                    changed |= allowed.len() != domains[a].len();
                    domains[a] = allowed;
                }
            }
            if !changed {
                break;
            }
            if Instant::now() >= deadline {
                return (None, true);
            }
        }
        let mut choices = domains
            .iter()
            .enumerate()
            .filter(|(_, d)| d.len() > 1)
            .min_by_key(|(_, d)| d.len())
            .map(|(s, d)| d.iter().map(|w| (s, *w)).collect::<Vec<_>>());
        for word in required {
            if domains.iter().any(|d| d.len() == 1 && d[0] == *word) {
                continue;
            }
            let placements: Vec<_> = domains
                .iter()
                .enumerate()
                .filter(|(_, d)| d.contains(word))
                .map(|(s, _)| (s, *word))
                .collect();
            if placements.is_empty() {
                return (None, false);
            }
            if choices.as_ref().is_none_or(|c| placements.len() < c.len()) {
                choices = Some(placements);
            }
        }
        let Some(choices) = choices else {
            let mut letters = vec![' '; grid.slots];
            for (s, d) in domains.iter().enumerate() {
                for (c, l) in grid.words[s].iter().zip(&words[d[0]]) {
                    letters[*c] = *l;
                }
            }
            return (Some(letters), false);
        };
        for (slot, word) in choices {
            let mut next = domains.clone();
            next[slot] = vec![word];
            let result = search(grid, words, next, distinct, deadline, required);
            if result.0.is_some() || result.1 {
                return result;
            }
        }
        (None, false)
    }
    search(grid, words, domains, distinct, deadline, required)
}

pub fn solve(
    grid: &Grid,
    dict: &Dictionary,
    distinct: bool,
    deadline: Instant,
    required: &[usize],
) -> (Option<Vec<char>>, bool) {
    if !required.is_empty() && !grid.words.is_empty() {
        return solve_required(grid, dict, distinct, deadline, required);
    }
    let mut state: SolverState = SolverState::new(grid);
    let steps = generate_solver_steps(grid, dict);

    let mut timed_out = false;
    if solve_step(
        &mut state,
        &steps,
        0,
        distinct,
        deadline,
        &mut timed_out,
        required,
    ) {
        (Some(state.result), false)
    } else {
        (None, timed_out)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    #[test]
    fn repeats_and_crossings() {
        let grid = Grid::new(vec![vec![0, 1, 2, 3, 4], vec![0, 5, 6, 7, 8]]);
        let dict = Dictionary::from_vec(vec!["apple".into()]);
        let deadline = Instant::now() + Duration::from_secs(1);
        assert!(solve(&grid, &dict, false, deadline, &[]).0.is_some());
        assert_eq!(solve(&grid, &dict, true, deadline, &[]), (None, false));
    }

    #[test]
    fn required_search_respects_crossings_distinctness_and_deadlines() {
        let grid = Grid::new(vec![vec![0, 1, 2, 3, 4], vec![0, 5, 6, 7, 8]]);
        let dict = Dictionary::from_vec(vec!["apple".into(), "berry".into()]);
        let deadline = Instant::now() + Duration::from_secs(1);
        // Repetition can satisfy both crossing slots, but cannot place both
        // required words: their first letters conflict.
        assert!(solve(&grid, &dict, false, deadline, &[0]).0.is_some());
        assert_eq!(solve(&grid, &dict, false, deadline, &[0, 1]), (None, false));
        assert_eq!(solve(&grid, &dict, true, deadline, &[0]), (None, false));
        assert_eq!(
            solve(&grid, &dict, false, Instant::now(), &[0]),
            (None, true)
        );
    }

    #[test]
    fn expired_deadline_is_not_infeasible() {
        let grid = Grid::new(vec![vec![0, 1, 2, 3, 4]]);
        let dict = Dictionary::from_vec(vec!["apple".into()]);
        assert_eq!(solve(&grid, &dict, true, Instant::now(), &[]), (None, true));
    }
}
