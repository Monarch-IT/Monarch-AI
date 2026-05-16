import os
import json
from pathlib import Path

class IDEBridge:
    def __init__(self):
        self.active_projects = []
        self.detect_projects()

    def detect_projects(self):
        """Attempts to find open projects in VS Code or PyCharm."""
        # 1. Check current directory (Monarch AI itself)
        monarch_root = Path("D:/Programmer/Projects/Monarch-AI")
        if monarch_root.exists():
            self.active_projects.append({
                "name": "Monarch AI",
                "path": str(monarch_root),
                "type": "native"
            })

        # 2. Check VS Code recent workspaces if possible (heuristic)
        # On Windows, VS Code stores recent in %APPDATA%/Code/User/globalStorage/storage.json
        # But that's complex to parse. We'll stick to scanning D:/Programmer/Projects/
        projects_dir = Path("D:/Programmer/Projects")
        if projects_dir.exists():
            for p in projects_dir.iterdir():
                if p.is_dir():
                    if (p / ".vscode").exists():
                        self.active_projects.append({"name": p.name, "path": str(p), "type": "vscode"})
                    elif (p / ".idea").exists():
                        self.active_projects.append({"name": p.name, "path": str(p), "type": "pycharm"})

    def get_project_files(self, project_name):
        for p in self.active_projects:
            if p["name"] == project_name:
                root = Path(p["path"])
                files = []
                for f in root.rglob("*"):
                    if f.is_file() and not any(part.startswith('.') for part in f.parts):
                        files.append(str(f.relative_to(root)))
                return files
        return []

    def read_project_file(self, project_name, relative_path):
        for p in self.active_projects:
            if p["name"] == project_name:
                fpath = Path(p["path"]) / relative_path
                if fpath.exists():
                    return fpath.read_text(encoding='utf-8', errors='ignore')
        return None

    def write_project_file(self, project_name, relative_path, content):
        for p in self.active_projects:
            if p["name"] == project_name:
                fpath = Path(p["path"]) / relative_path
                fpath.parent.mkdir(parents=True, exist_ok=True)
                fpath.write_text(content, encoding='utf-8')
                return True
        return False

if __name__ == "__main__":
    bridge = IDEBridge()
    print(json.dumps(bridge.active_projects, indent=2))
