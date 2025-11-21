import logging
import platform
import subprocess
import os
from flask import Flask, request, jsonify
from flask_cors import CORS

# Настройка логирования
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)  # Разрешаем CORS для веб-приложения

# =============== Команды для Windows ===============
WINDOWS_APPS = {
    'chrome': 'start chrome',
    'хром': 'start chrome',
    'notepad': 'notepad',
    'блокнот': 'notepad',
    'calculator': 'calc',
    'калькулятор': 'calc',
    'explorer': 'explorer',
    'проводник': 'explorer',
    'discord': r'C:\Users\%USERNAME%\AppData\Local\Discord\Update.exe --processStart Discord.exe',
    'дискорд': r'C:\Users\%USERNAME%\AppData\Local\Discord\Update.exe --processStart Discord.exe',
    'spotify': r'C:\Users\%USERNAME%\AppData\Roaming\Spotify\Spotify.exe',
    'спотифай': r'C:\Users\%USERNAME%\AppData\Roaming\Spotify\Spotify.exe',
    'steam': r'C:\Program Files (x86)\Steam\steam.exe',
    'стим': r'C:\Program Files (x86)\Steam\steam.exe',
    'vscode': 'code',
    'код': 'code',
    'telegram': r'C:\Users\%USERNAME%\AppData\Roaming\Telegram Desktop\Telegram.exe',
    'телеграм': r'C:\Users\%USERNAME%\AppData\Roaming\Telegram Desktop\Telegram.exe',
}

# =============== Команды для macOS ===============
MACOS_APPS = {
    'chrome': 'open -a "Google Chrome"',
    'хром': 'open -a "Google Chrome"',
    'notepad': 'open -a TextEdit',
    'блокнот': 'open -a TextEdit',
    'calculator': 'open -a Calculator',
    'калькулятор': 'open -a Calculator',
    'explorer': 'open ~',
    'проводник': 'open ~',
    'discord': 'open -a Discord',
    'дискорд': 'open -a Discord',
    'spotify': 'open -a Spotify',
    'спотифай': 'open -a Spotify',
    'steam': 'open -a Steam',
    'стим': 'open -a Steam',
    'vscode': 'open -a "Visual Studio Code"',
    'код': 'open -a "Visual Studio Code"',
    'telegram': 'open -a Telegram',
    'телеграм': 'open -a Telegram',
}

# =============== Команды для Linux ===============
LINUX_APPS = {
    'chrome': 'google-chrome',
    'notepad': 'gedit',
    'calculator': 'gnome-calculator',
    'explorer': 'nautilus',
    'discord': 'discord',
    'spotify': 'spotify',
    'steam': 'steam',
    'vscode': 'code',
    'telegram': 'telegram-desktop',
}


def get_apps_for_platform():
    """Возвращает словарь приложений для текущей ОС"""
    system = platform.system()
    if system == 'Windows':
        return WINDOWS_APPS
    elif system == 'Darwin':
        return MACOS_APPS
    else:
        return LINUX_APPS


@app.route('/api/open-app', methods=['POST'])
def open_app():
    """Открывает десктопное приложение"""
    try:
        data = request.json
        app_name = data.get('app', '').lower()

        logger.info(f"📱 Attempting to open app: {app_name}")

        apps = get_apps_for_platform()

        if app_name not in apps:
            logger.warning(f"❌ App not found: {app_name}")
            return jsonify({
                'success': False,
                'message': f'Приложение {app_name} не найдено'
            }), 404

        command = apps[app_name]

        # Выполняем команду
        if platform.system() == 'Windows':
            subprocess.Popen(command, shell=True)
        else:
            subprocess.Popen(command, shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

        logger.info(f"✅ Successfully opened: {app_name}")
        return jsonify({
            'success': True,
            'message': f'Приложение {app_name} открыто'
        })

    except Exception as e:
        logger.error(f"❌ Error opening app: {str(e)}")
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500


@app.route('/api/system-command', methods=['POST'])
def system_command():
    """Выполняет безопасные системные команды"""
    try:
        data = request.json
        command = data.get('command', '')

        logger.info(f"🖥️ System command requested: {command}")

        # Безопасные системные команды
        safe_commands = {
            'shutdown': 'shutdown /s /t 60' if platform.system() == 'Windows' else 'shutdown -h +1',
            'выключить': 'shutdown /s /t 60' if platform.system() == 'Windows' else 'shutdown -h +1',
            'restart': 'shutdown /r /t 60' if platform.system() == 'Windows' else 'shutdown -r +1',
            'перезагрузка': 'shutdown /r /t 60' if platform.system() == 'Windows' else 'shutdown -r +1',
            'lock': 'rundll32.exe user32.dll,LockWorkStation' if platform.system() == 'Windows' else 'pmset displaysleepnow',
            'заблокировать': 'rundll32.exe user32.dll,LockWorkStation' if platform.system() == 'Windows' else 'pmset displaysleepnow',
            'sleep': 'rundll32.exe powrprof.dll,SetSuspendState 0,1,0' if platform.system() == 'Windows' else 'pmset sleepnow',
            'сон': 'rundll32.exe powrprof.dll,SetSuspendState 0,1,0' if platform.system() == 'Windows' else 'pmset sleepnow',
        }

        if command in safe_commands:
            subprocess.Popen(safe_commands[command], shell=True)
            logger.info(f"✅ System command executed: {command}")
            return jsonify({
                'success': True,
                'message': f'Команда {command} выполнена'
            })
        else:
            logger.warning(f"⚠️ Unsafe command rejected: {command}")
            return jsonify({
                'success': False,
                'message': 'Команда не разрешена по соображениям безопасности'
            }), 403

    except Exception as e:
        logger.error(f"❌ Error executing system command: {str(e)}")
        return jsonify({
            'success': False,
            'message': str(e)
        }), 500


@app.route('/health', methods=['GET'])
def health():
    """Проверка здоровья сервера"""
    return jsonify({
        'status': 'ok',
        'platform': platform.system(),
        'available_apps': len(get_apps_for_platform())
    })


@app.route('/api/list-apps', methods=['GET'])
def list_apps():
    """Возвращает список доступных приложений"""
    apps = get_apps_for_platform()
    return jsonify({
        'apps': list(apps.keys()),
        'platform': platform.system()
    })


if __name__ == '__main__':
    print('=' * 60)
    print('🚀 MONARCH AI - Локальный Сервер Управления')
    print('=' * 60)
    print(f'📍 Адрес: http://localhost:5000')
    print(f'💻 Платформа: {platform.system()}')
    print(f'📱 Доступно приложений: {len(get_apps_for_platform())}')
    print('=' * 60)
    print('\n✅ Сервер готов к приему команд!\n')
    print('Используйте голосовые команды в Monarch AI:')
    print('  - "Монарх, открой блокнот"')
    print('  - "Монарх, запусти Discord"')
    print('  - "Монарх, открой калькулятор"')
    print('\n⚠️  Нажмите Ctrl+C для остановки сервера\n')

    app.run(host='localhost', port=5000, debug=False)