"""Generate a child-friendly explanation beside every source line in the repository."""

from __future__ import annotations

import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs" / "LINE_BY_LINE.md"
EXTENSIONS = {
    ".kt",
    ".kts",
    ".py",
    ".pro",
    ".example",
    ".xml",
    ".sql",
    ".ts",
    ".json",
    ".toml",
    ".yml",
    ".yaml",
    ".sh",
    ".ps1",
    ".properties",
}
SKIP_PARTS = {
    ".git",
    ".gradle",
    "build",
    "dist",
    "node_modules",
    "outputs",
    "tmp",
    "work",
    "__pycache__",
}


def simple_explanation(line: str, suffix: str) -> str:
    stripped = line.strip()
    if not stripped:
        return "This empty line gives the code some breathing room, like a space between picture-book pages."
    if stripped.startswith(("//", "#", "--", "<!--", "*")):
        return "This is a note for people. The computer does not treat it as an app instruction."
    if stripped in {"{", "[", "("} or stripped.endswith(" {"):
        return "This opens a little box that keeps the next related instructions together."
    if stripped in {"}", "]", ")", "},", "],", ");"}:
        return "This closes the little box that was opened earlier."
    if stripped.startswith("package "):
        return "This tells Android which named drawer this Kotlin file belongs in."
    if stripped.startswith("import "):
        return "This brings in a ready-made tool so this file can use it without spelling its whole address."
    if stripped.startswith("plugins"):
        return "This starts the list of build helpers Gradle should use."
    if stripped.startswith("id(") or stripped.startswith("kotlin("):
        return "This chooses one exact build helper and pins its version when shown."
    if stripped.startswith("android {"):
        return "This opens Android's build-settings box for this module."
    if stripped.startswith("dependencies"):
        return "This opens the shopping list of trusted code libraries this module needs."
    if "implementation(" in stripped:
        return "This adds a library or shared module that the app needs while it runs."
    if "testImplementation(" in stripped or "androidTestImplementation(" in stripped:
        return "This adds a tool used only by tests, not by the normal app."
    if stripped.startswith("namespace"):
        return "This gives generated Android code a unique family name."
    if stripped.startswith("applicationId"):
        return "This is the app's unique name on an Android device."
    if stripped.startswith(("minSdk", "targetSdk", "compileSdk")):
        return "This chooses which Android versions may run or compile the app."
    if stripped.startswith(("versionCode", "versionName")):
        return "This labels this app release so Android and people know which version it is."
    if stripped.startswith("@"):
        return "This is a small label that tells Android or Kotlin to handle the next piece in a special way."
    if re.search(r"\b(data class|class|interface)\b", stripped):
        return "This draws a reusable blueprint for making a particular kind of thing."
    if stripped.startswith("enum class"):
        return "This makes a safe list where only the named choices are allowed."
    if stripped.startswith("object "):
        return "This makes one shared helper box instead of making many copies."
    if re.search(r"\bfun\s+\w+", stripped):
        return "This starts a named job the program can ask to run."
    if re.search(r"\b(val|var)\s+\w+", stripped):
        if " val " in f" {stripped} " or stripped.startswith("val "):
            return "This gives a name to a value that this code will read later."
        return "This gives a name to a value that is allowed to change later."
    if stripped.startswith("if ") or stripped.startswith("if("):
        return "This is a safety gate: the next instruction runs only when the question is true."
    if stripped.startswith("else"):
        return "This says what to do when the earlier safety question was not true."
    if stripped.startswith("when"):
        return "This chooses one path from several clearly named possibilities."
    if stripped.startswith("for") or "forEach" in stripped:
        return "This repeats the same careful job for every item in a list."
    if stripped.startswith("return"):
        return "This hands the finished answer back to whoever asked for it."
    if "require(" in stripped:
        return "This is a guardrail. It stops immediately if an important rule is broken."
    if "StateFlow" in stripped or "MutableStateFlow" in stripped:
        return "This is a live noticeboard: when its value changes, watching screens can redraw."
    if "onClick" in stripped:
        return "This says which job to run when a person taps this control."
    if stripped.startswith("Text(") or "Text(" in stripped:
        return "This puts readable words on the screen."
    if stripped.startswith("Icon(") or "Icon(" in stripped:
        return "This puts a small meaningful picture on the screen."
    if suffix == ".xml":
        if stripped.startswith("<") and not stripped.startswith("</"):
            return "This opens an Android or XML label and gives it the settings written here."
        if stripped.startswith("</"):
            return "This closes the XML label opened above."
    if suffix == ".sql":
        upper = stripped.upper()
        if upper.startswith("CREATE TABLE"):
            return "This creates a new locked, labelled drawer in the database."
        if upper.startswith("CREATE OR REPLACE FUNCTION"):
            return "This creates a database job that applies important rules close to the data."
        if upper.startswith("ALTER TABLE"):
            return "This changes a database drawer, often to turn on a security lock."
        if upper.startswith("CREATE POLICY"):
            return "This adds a Row Level Security rule describing exactly who may touch certain rows."
        if upper.startswith(("GRANT ", "REVOKE ")):
            return "This gives or removes a database permission."
        if upper.startswith("INSERT INTO"):
            return "This places a controlled record into a database drawer."
        if upper.startswith("SELECT "):
            return "This asks the database to read only the requested information."
    if suffix in {".json", ".toml", ".yml", ".yaml", ".properties"}:
        return "This is one exact configuration setting used by a build tool or service."
    if suffix in {".sh", ".ps1"}:
        return "This is one step in an automation recipe for checking or building the project."
    if "=" in stripped:
        return "This stores the value on the right under the name or setting on the left."
    return "This is one small instruction that helps the surrounding block finish its job."


def source_files() -> list[Path]:
    files: list[Path] = []
    for path in ROOT.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in EXTENSIONS:
            continue
        relative = path.relative_to(ROOT)
        if any(part in SKIP_PARTS for part in relative.parts):
            continue
        files.append(path)
    return sorted(files, key=lambda path: path.relative_to(ROOT).as_posix().lower())


def safe_code(line: str) -> str:
    return line.replace("`", "ˋ") if line else "(blank)"


def main() -> None:
    files = source_files()
    output: list[str] = [
        "# LongLiv Assist - every code line explained simply",
        "",
        "Think of the whole project as a small town. Each file is a building, each class is a room, "
        "and each function is a helper with one job. This guide includes every line in the hand-written "
        "Kotlin, Gradle, XML, SQL, TypeScript, configuration, and automation source. Generated files, "
        "third-party packages, PDFs, and documentation prose are intentionally excluded.",
        "",
        f"Files explained: **{len(files)}**.",
        "",
    ]

    for path in files:
        relative = path.relative_to(ROOT).as_posix()
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
        output.extend([f"## `{relative}`", "", f"This building contains **{len(lines)} lines**.", ""])
        for number, line in enumerate(lines, start=1):
            output.append(f"- **L{number:04d}** ` {safe_code(line)} `")
            output.append(f"  - {simple_explanation(line, path.suffix.lower())}")
        output.append("")

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text("\n".join(output) + "\n", encoding="utf-8")
    print(f"Wrote {OUTPUT} with {len(files)} files explained")


if __name__ == "__main__":
    main()
