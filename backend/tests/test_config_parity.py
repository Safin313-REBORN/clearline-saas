import pathlib
import re

from app.config import FREE_PLAN_ITEM_LIMIT, PASSWORD_MAX, PASSWORD_MIN


def test_frontend_backend_constants_parity():
    constants_path = (
        pathlib.Path(__file__).resolve().parents[2]
        / "frontend"
        / "src"
        / "lib"
        / "constants.ts"
    )
    text = constants_path.read_text(encoding="utf-8")

    expected = {
        "PASSWORD_MIN": PASSWORD_MIN,
        "PASSWORD_MAX": PASSWORD_MAX,
        "FREE_PLAN_ITEM_LIMIT": FREE_PLAN_ITEM_LIMIT,
    }
    for name, value in expected.items():
        match = re.search(rf"export const {name}\s*=\s*(\d+)\s*;", text)
        assert match is not None, f"Missing {name} in frontend/src/lib/constants.ts"
        assert int(match.group(1)) == value, (
            f"Config drift for {name}: frontend={match.group(1)} backend={value}"
        )
