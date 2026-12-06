from copy import deepcopy

import pytest

from src.puzzle_metadata import validate_metadata

THEME = {
    "title": "Christmas",
    "words": ["MERRY", "JOLLY", "SANTA", "GIFTS", "JESUS"],
    "titleStyle": {"pattern": "stripes", "colors": ["#ff0000", "#008000"]},
    "celebrationShape": "star",
}


def test_legacy_and_themed_metadata():
    assert validate_metadata({}, set()) == {"collection": "regular"}
    data = {"releaseDate": "2026-12-25", "theme": THEME}
    assert validate_metadata(data, set(THEME["words"]))["theme"] == THEME
    halloween = {
        "title": "Halloween",
        "words": ["GHOST", "GHOUL", "TRICK", "TREAT"],
        "titleStyle": {"pattern": "solid", "colors": ["#ff8000"]},
        "celebrationShape": "skull",
    }
    validate_metadata(
        {"theme": halloween, "releaseDate": "2026-10-31"}, set(halloween["words"])
    )


@pytest.mark.parametrize(
    "field,value",
    [
        ("releaseDate", "2026-02-30"),
        ("releaseDate", "2026-1-01"),
        ("name", ""),
        ("collection", "other"),
        ("theme", None),
    ],
)
def test_invalid_metadata(field, value):
    with pytest.raises(ValueError):
        validate_metadata({field: value}, set())


def test_theme_answers_and_style():
    for field, value in [
        ("words", ["MERRY", "MERRY"]),
        ("words", ["OTHER"]),
        ("celebrationShape", "circle"),
        ("titleStyle", {"pattern": "solid", "colors": ["red"]}),
    ]:
        theme = deepcopy(THEME)
        theme[field] = value
        with pytest.raises(ValueError):
            validate_metadata({"theme": theme}, set(THEME["words"]))
