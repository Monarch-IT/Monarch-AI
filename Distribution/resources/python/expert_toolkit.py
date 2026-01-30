import os
import sys
import subprocess
import json

class ExpertToolkit:
    @staticmethod
    def get_system_summary():
        """Returns a high-level technical summary of the environment."""
        return {
            "os": sys.platform,
            "cwd": os.getcwd(),
            "python_version": sys.version,
            "cpu_arch": os.environ.get("PROCESSOR_ARCHITECTURE", "unknown"),
            "username": os.environ.get("USERNAME", "unknown")
        }

    @staticmethod
    def analyze_process_tree(pids=None):
        """Analyzes active processes via PowerShell for high-level insight."""
        cmd = "Get-Process | Select-Object Id, ProcessName, CPU, WorkingSet | ConvertTo-Json"
        try:
            res = subprocess.check_output(["powershell", "-NoProfile", "-Command", cmd], text=True)
            return json.loads(res)
        except:
            return "Failed to fetch process tree"

    @staticmethod
    def explain_command_logic(task):
        """Mocked scientific database for OS commands."""
        db = {
            "find_file": "Use 'Get-ChildItem -Path C:\\ -Filter *name* -Recurse -ErrorAction SilentlyContinue'",
            "kill_task": "Use 'Stop-Process -Name name -Force' or 'taskkill /F /IM name.exe'",
            "network_ips": "Use 'Get-NetIPAddress' or 'ipconfig'",
            "registry_read": "Use 'Get-ItemProperty -Path Registry::HKEY_LOCAL_MACHINE\\...'"
        }
        return db.get(task, "Search Windows documentation for: " + task)

if __name__ == "__main__":
    tk = ExpertToolkit()
    print(json.dumps(tk.get_system_summary()))
