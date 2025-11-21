const LOCAL_SERVER_URL = 'http://localhost:5000';

export const localDesktopService = {
  /**
   * Открывает десктопное приложение
   */
  async openApp(appName: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      const response = await fetch(`${LOCAL_SERVER_URL}/api/open-app`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ app: appName.toLowerCase() }),
      });

      const result = await response.json();
      console.log('🖥️ Desktop app response:', result);
      return result;
    } catch (error) {
      console.error('❌ Error connecting to local server:', error);
      return {
        success: false,
        message: 'Не удалось подключиться к локальному серверу. Убедитесь, что Python сервер запущен.'
      };
    }
  },

  /**
   * Выполняет системную команду
   */
  async executeSystemCommand(command: string): Promise<{
    success: boolean;
    message: string;
  }> {
    try {
      const response = await fetch(`${LOCAL_SERVER_URL}/api/system-command`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ command }),
      });

      return await response.json();
    } catch (error) {
      console.error('❌ Error executing system command:', error);
      return {
        success: false,
        message: 'Не удалось выполнить команду'
      };
    }
  },

  /**
   * Проверяет доступность локального сервера
   */
  async checkHealth(): Promise<boolean> {
    try {
      const response = await fetch(`${LOCAL_SERVER_URL}/health`);
      return response.ok;
    } catch {
      return false;
    }
  },

  /**
   * Получает список доступных приложений
   */
  async listApps(): Promise<string[]> {
    try {
      const response = await fetch(`${LOCAL_SERVER_URL}/api/list-apps`);
      const data = await response.json();
      return data.apps || [];
    } catch {
      return [];
    }
  }
};