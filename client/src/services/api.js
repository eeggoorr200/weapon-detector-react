// Импорт библиотеки axios для выполнения HTTP-запросов
import axios from 'axios';

// Определение базового URL для API с приоритетами:
// process.env.REACT_APP_API_BASE_URL - переменная окружения из .env файла
// Если нет, и мы в браузере (window существует), то текущий origin + /api
// Если нет, то относительный путь /api
// Если все выше не определено, то http://localhost:3001/api (локальный сервер разработки)
const API_BASE_URL =
  process.env.REACT_APP_API_BASE_URL ||
  (typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/api`
    : '/api') ||
  'http://localhost:3001/api';

// Создание настроенного экземпляра axios:
// baseURL - базовый URL для всех запросов
// timeout - таймаут 30 секунд (30000 мс) для запросов
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

// Объявление переменной для хранения токена авторизации
let authToken = null;

// Добавление кастомного метода setToken к экземпляру axios
// Позволяет устанавливать токен авторизации
api.setToken = (token) => {
  // Сохранение токена в переменной authToken
  authToken = token;
  // Установка/удаление заголовка Authorization:
  // Если токен передан - добавляет заголовок Bearer {token}
  // Если токен null или undefined - удаляет заголовок
  // Формат Bearer - стандартный для JWT-токенов
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
};

// Добавление перехватчика (interceptor) для запросов
// Выполняется перед каждым запросом
api.interceptors.request.use(
  // Обработчик успешного запроса:
  // Проверяет наличие токена и отсутствие заголовка Authorization
  // Добавляет заголовок, если токен есть
  // Всегда возвращает конфигурацию запроса
  (config) => {
    if (authToken && !config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${authToken}`;
    }
    return config;
  },
  // Обработчик ошибки запроса:
  // Просто передает ошибку дальше (не обрабатывает)
  (error) => {
    return Promise.reject(error);
  }
);

// Добавление перехватчика для ответов
// Выполняется после получения ответа от сервера
api.interceptors.response.use(
  // Обработчик успешного ответа:
  // Просто возвращает ответ без изменений
  (response) => response,
  // Обработчик ошибки ответа:
  // Проверяет код состояния HTTP 401 (Unauthorized)
  (error) => {
    if (error.response?.status === 401) {
      // Проверка, что это не ошибка соединения:
      // ECONNREFUSED - ошибка, когда сервер недоступен
      // Обрабатываем только 401 ошибку, не связанную с недоступностью сервера
      if (!error.code || error.code !== 'ECONNREFUSED') {
        // Очистка данных пользователя из localStorage
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        // Очистка токена из памяти и заголовков axios
        authToken = null;
        delete api.defaults.headers.common['Authorization'];
        // Перенаправление на страницу входа:
        // Через 100 мс (для гарантии завершения очистки)
        // Использует полную перезагрузку страницы (window.location.href)
        setTimeout(() => {
          window.location.href = '/login';
        }, 100);
      }
    }
    // Всегда отклоняем промис с ошибкой:
    // Позволяет обрабатывать ошибки в вызывающем коде
    return Promise.reject(error);
  }
);

// Экспорт настроенного экземпляра axios
export default api;