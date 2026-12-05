import threeLicense from "../../node_modules/three/LICENSE?raw";
import wordnikLicense from "../../../data/LICENSE.wordnik?raw";
import wordleLicense from "../../../data/LICENSE.wordle-list?raw";
import wordfreqNotice from "../../../data/NOTICE.wordfreq?raw";
import vocabularyUrl from "../../../curated_wordlist.md?url";
function escapeText(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
export function attributionsMarkup() {
  return `<section id="attributions" tabindex="-1"><h2>Attributions</h2><p>The puzzle and accepted-word vocabulary is curated from <a href="https://github.com/wordnik/wordlist">Wordnik’s game word list</a> (© 2020 Wordnik, MIT), scored using <a href="https://github.com/rspeer/wordfreq">wordfreq 3.1.1</a> (© 2022 Robyn Speer), then filtered and edited by human reviewers. <a href="${vocabularyUrl}" download="wordcube-vocabulary.txt">Download the adapted vocabulary</a>, shared under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p><p>wordfreq credits Google Books Ngrams, Leeds Internet Corpus, Wikipedia, ParaCrawl, OPUS OpenSubtitles 2018 / OpenSubtitles, and the freely available SUBTLEX data by Marc Brysbaert et al. Full notices follow. Earlier vocabulary experiments used <a href="https://github.com/tabatkins/wordle-list">Tab Atkins Jr.’s wordle-list</a> (© 2022, MIT).</p><p>3D rendering uses <a href="https://threejs.org/">Three.js</a> (MIT).</p>${[
    ["Three.js MIT license", threeLicense],
    ["Wordnik MIT license", wordnikLicense],
    ["wordfreq data notices", wordfreqNotice],
    ["Historical wordle-list MIT license", wordleLicense],
  ]
    .map(
      ([title, notice]) =>
        `<details><summary>${title}</summary><pre>${escapeText(notice)}</pre></details>`,
    )
    .join("")}</section>`;
}
