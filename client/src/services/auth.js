// Импорт необходимых функций из React:
// createContext - создание контекста для передачи данных через дерево компонентов
// useState - хук для управления состоянием
// useContext - хук для доступа к контексту
// useEffect - хук для выполнения побочных эффектов
import React, { createContext, useState, useContext, useEffect } from 'react';
// Импорт настроенного экземпляра axios для API-запросов
import api from './api';

// Создание контекста аутентификации:
// createContext(null) создает новый контекст с начальным значением null
// Контекст будет хранить все данные и методы для работы с аутентификацией
const AuthContext = createContext(null);

// Создание кастомного хука useAuth:
// Экспортируется для использования в других компонентах
// Предоставляет удобный доступ к контексту аутентификации
export const useAuth = () => {
  // Получение значения контекста:
  // Использует хук useContext для доступа к AuthContext
  // Возвращает значение, которое было передано в AuthContext.Provider
  const context = useContext(AuthContext);
  // Защита от использования вне провайдера:
  // Проверяет, существует ли контекст
  // Если контекста нет (значение undefined), выбрасывает ошибку
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  // Возвращение значения контекста
  return context;
};

// Создание компонента-провайдера AuthProvider:
// Экспортируется для обертывания приложения
// Принимает children - дочерние компоненты, которым будет доступен контекст
export const AuthProvider = ({ children }) => {
  // Состояние пользователя:
  // user - текущий пользователь или null, если не авторизован
  // setUser - функция для обновления состояния пользователя
  const [user, setUser] = useState(null);
  // Состояние загрузки:
  // loading - флаг, указывающий на процесс загрузки данных аутентификации
  // Начальное значение true - при монтировании компонента идет загрузка
  const [loading, setLoading] = useState(true);

  // Эффект для проверки аутентификации при монтировании:
  // Выполняется один раз при монтировании компонента (пустой массив зависимостей [])
  useEffect(() => {
    // Получение данных из localStorage:
    // token - JWT-токен из localStorage
    // storedUser - строковое представление данных пользователя
    const token = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    
    // Проверка наличия данных в localStorage:
    // Если есть и токен, и данные пользователя
    if (token && storedUser) {
      // Восстановление сессии:
      // JSON.parse(storedUser) - преобразование строки обратно в объект
      // setUser() - установка пользователя в состояние
      // api.setToken(token) - установка токена в axios
      // При ошибке парсинга - очистка localStorage
      try {
        setUser(JSON.parse(storedUser));
        api.setToken(token);
      } catch (error) {
        console.error('Error parsing stored user:', error);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
      }
    }
    // Завершение загрузки:
    // setLoading(false) - устанавливает флаг загрузки в false
    // Пустой массив зависимостей [] означает, что эффект выполнится только один раз
    setLoading(false);
  }, []);

  // Функция входа пользователя:
  // Принимает имя пользователя и пароль
  // async - функция возвращает Promise
  const login = async (username, password) => {
    // Выполнение запроса на сервер:
    // POST запрос на эндпоинт /login
    // Передача объекта с username и password
    try {
      const response = await api.post('/login', { username, password });
      // Деструктуризация ответа сервера:
      // token - JWT-токен для аутентификации
      // role - роль пользователя (например, 'user', 'admin')
      // username: userUsername - переименование, чтобы избежать конфликта имен
      const { token, role, username: userUsername } = response.data;
      
      // Создание объекта пользователя:
      // Объект содержит все необходимые данные пользователя
      const userData = { username: userUsername, role, token };
      
      // Сохранение данных в localStorage:
      // token сохраняется как строка
      // userData преобразуется в JSON-строку с помощью JSON.stringify
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
      // Обновление состояния:
      // api.setToken(token) - установка токена в axios
      // setUser(userData) - обновление состояния пользователя в React
      api.setToken(token);
      setUser(userData);
      
      // Успешный ответ:
      // Возвращает объект с флагом успеха и ролью пользователя
      return { success: true, role };
      // Обработка ошибок:
      // Возвращает объект с флагом ошибки
      // Извлекает сообщение об ошибке из ответа сервера или использует стандартное
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.error || 'Login failed' 
      };
    }
  };

  // Функция выхода пользователя:
  // Асинхронная функция для выполнения запроса на сервер
  const logout = async () => {
    // Запрос на сервер для выхода:
    // POST запрос на /logout с токеном в заголовках
    // Блок try-catch обрабатывает возможные ошибки
    try {
      if (user?.token) {
        await api.post('/logout', {}, {
          headers: { Authorization: `Bearer ${user.token}` }
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
      // Очистка данных (выполняется всегда):
      // Удаление данных из localStorage
      // Очистка токена в axios
      // Сброс состояния пользователя
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      api.setToken(null);
      setUser(null);
    }
  };

  // Создание объекта значения контекста:
  // user - данные пользователя
  // login, logout - функции для входа/выхода
  // loading - флаг загрузки
  // isAuthenticated: !!user - преобразует user в boolean (true, если user не null)
  // isAdmin - проверка, является ли пользователь администратором
  const value = {
    user,
    login,
    logout,
    loading,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin'
  };

  // Рендеринг провайдера контекста:
  // AuthContext.Provider - компонент, который предоставляет значение контекста
  // value={value} - передача созданного объекта значения
  // {children} - отображение дочерних компонентов
  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};