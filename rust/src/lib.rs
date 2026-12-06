//! Python binding around the vendored Crossword Composer search.
mod dictionary;
mod grid;
mod index;
mod solver;

use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;
use std::collections::HashSet;
use std::time::{Duration, Instant};

#[pyfunction]
#[pyo3(signature = (words, slots, distinct, seconds, required_words=Vec::new()))]
fn solve(
    py: Python<'_>,
    words: Vec<String>,
    slots: Vec<Vec<usize>>,
    distinct: bool,
    seconds: f64,
    required_words: Vec<String>,
) -> PyResult<(String, Option<String>)> {
    if !seconds.is_finite() || seconds <= 0.0 || seconds > 86400.0 {
        return Err(PyValueError::new_err("seconds must be in (0, 86400]"));
    }
    if words.is_empty()
        || words
            .iter()
            .any(|w| w.len() != 5 || !w.bytes().all(|c| c.is_ascii_lowercase()))
        || slots.is_empty()
        || slots
            .iter()
            .any(|s| s.len() != 5 || s.iter().any(|&i| i >= slots.len() * 5))
    {
        return Err(PyValueError::new_err(
            "expected five-letter words and valid five-cell lines",
        ));
    }
    let mut words = words;
    let mut seen = HashSet::new();
    words.retain(|word| seen.insert(word.clone()));
    if required_words
        .iter()
        .any(|w| w.len() != 5 || !w.bytes().all(|c| c.is_ascii_lowercase()))
    {
        return Err(PyValueError::new_err(
            "expected lowercase five-letter required words",
        ));
    }
    for word in &required_words {
        if seen.insert(word.clone()) {
            words.push(word.clone());
        }
    }
    let mut required: Vec<usize> = required_words
        .iter()
        .map(|word| {
            words
                .iter()
                .position(|candidate| candidate == word)
                .unwrap()
        })
        .collect();
    required.sort_unstable();
    required.dedup();
    if distinct && words.len() < slots.len() {
        return Ok(("INFEASIBLE".into(), None));
    }
    Ok(py.detach(move || {
        let deadline = Instant::now() + Duration::from_secs_f64(seconds);
        let dict = dictionary::Dictionary::from_vec(words);
        let grid = grid::Grid::new(slots);
        let (result, timed_out) = solver::solve(&grid, &dict, distinct, deadline, &required);
        match result {
            Some(letters) => ("FEASIBLE".into(), Some(letters.into_iter().collect())),
            None if timed_out => ("UNKNOWN".into(), None),
            None => ("INFEASIBLE".into(), None),
        }
    }))
}

#[pymodule]
fn _native(m: &Bound<'_, PyModule>) -> PyResult<()> {
    m.add_function(wrap_pyfunction!(solve, m)?)?;
    Ok(())
}
