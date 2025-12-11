// Импорт React и хука useState для управления состоянием компонента
import React, { useState } from 'react';
// Импорт хука useNavigate из react-router-dom:
// Используется для программной навигации (переход между страницами)
import { useNavigate } from 'react-router-dom';
// Импорт кастомного хука useAuth из контекста аутентификации:
// ../services/auth - путь на один уровень выше в директории services
import { useAuth } from '../services/auth';
// Импорт компонента FlashMessage:
// Компонент для отображения всплывающих сообщений
// Путь ./common/FlashMessage - означает, что файл находится в папке common на том же уровне
import FlashMessage from './common/FlashMessage';

// Объявление функционального компонента Login
const Login = () => {
  // Состояние для имени пользователя:
  // username - текущее значение поля ввода логина
  // setUsername - функция для обновления этого значения
  // Начальное значение - пустая строка
  const [username, setUsername] = useState('');
  // Состояние для пароля:
  // Аналогично username, но для поля пароля
  const [password, setPassword] = useState('');
  // Состояние для текста всплывающего сообщения:
  // Хранит текст сообщения для пользователя
  // Пустая строка означает, что сообщение не отображается
  const [flashMessage, setFlashMessage] = useState('');
  // Состояние для типа сообщения:
  // Определяет стиль сообщения (success, error, warning, info)
  // По умолчанию 'info'
  const [flashType, setFlashType] = useState('info');
  // Состояние загрузки:
  // loading - флаг, указывающий на выполнение запроса
  // Используется для блокировки формы во время загрузки
  // Начальное значение false (не загружается)
  const [loading, setLoading] = useState(false);
  
  // Получение функции login из контекста аутентификации:
  // Использует хук useAuth() для доступа к функции login
  // Эта функция определена в AuthProvider и выполняет запрос к серверу
  const { login } = useAuth();
  // Инициализация хука навигации:
  // Создает функцию navigate для перехода между страницами
  const navigate = useNavigate();

  // Вспомогательная функция для установки сообщений:
  // Принимает текст сообщения и тип (по умолчанию 'info')
  // Устанавливает оба состояния одним вызовом
  // Упрощает код, уменьшает дублирование
  const setFlash = (message, type = 'info') => {
    setFlashMessage(message);
    setFlashType(type);
  };

  // Обработчик отправки формы:
  // async - функция возвращает Promise для работы с асинхронными операциями
  // Принимает событие e (event)
  const handleSubmit = async (e) => {
    // Отмена стандартного поведения формы:
    // Предотвращает перезагрузку страницы при отправке формы
    e.preventDefault();
    // Начало процесса входа:
    // setLoading(true) - показывает индикатор загрузки
    // setFlash('') - очищает предыдущие сообщения
    setLoading(true);
    setFlash('');

    // Вызов функции входа:
    // await - ожидает завершения асинхронного запроса
    // Передает имя пользователя и пароль в функцию login
    // Возвращает объект result с информацией об успехе/ошибке
    const result = await login(username, password);
    
    // Обработка успешного входа:
    // Устанавливает успешное сообщение
    // Тип сообщения 'success' (обычно зеленый цвет)
    if (result.success) {
      setFlash('Вход выполнен успешно!', 'success');
      // Перенаправление в зависимости от роли:
      // Если роль 'admin' - перенаправляет на страницу администратора
      // В противном случае - на пользовательскую страницу
      // navigate() изменяет URL и перерисовывает компонент
      if (result.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/user');
      }
      // Обработка ошибки входа:
      // Устанавливает сообщение об ошибке
      // Использует ошибку из ответа сервера или стандартное сообщение
      // Тип сообщения 'error' (обычно красный цвет)
    } else {
      setFlash(result.error || 'Ошибка входа', 'error');
    }
    
    // Завершение процесса входа:
    // Снимает индикатор загрузки независимо от результата
    setLoading(false);
  };

  // Начало JSX-разметки:
  // Основной контейнер с CSS-классом для стилизации
  return (
    <div className="login-container">
      {/* Заголовок приложения */}
      <h1>Weapon Detector</h1>
      
      {/* Компонент всплывающего сообщения:
          message={flashMessage} - передает текст сообщения
          type={flashType} - передает тип сообщения
          onClose={() => setFlash('')} - обработчик закрытия (очищает сообщение) */}
      <FlashMessage 
        message={flashMessage} 
        type={flashType}
        onClose={() => setFlash('')}
      />

      {/* Контейнер формы с заголовком */}
      <div className="card">
        <h2>Вход в систему</h2>
        {/* Форма с привязкой обработчика handleSubmit */}
        <form onSubmit={handleSubmit}>
          {/* Поле ввода логина:
              label связан с input через htmlFor="username"
              value={username} - привязка к состоянию
              onChange - обновляет состояние при вводе
              required - обязательное поле
              disabled={loading} - блокируется во время загрузки */}
          <label htmlFor="username">Логин</label>
          <input
            id="username"
            type="text"
            placeholder="Ваш логин"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
            disabled={loading}
          />
          
          {/* Поле ввода пароля (аналогично логину):
              type="password" - скрывает вводимые символы */}
          <label htmlFor="password">Пароль</label>
          <input
            id="password"
            type="password"
            placeholder="Пароль"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
          />
          
          {/* Кнопка отправки:
              disabled={loading} - неактивна во время загрузки
              Текст меняется в зависимости от состояния loading */}
          <div className="actions">
            <button type="submit" disabled={loading}>
              {loading ? 'Вход...' : 'Войти'}
            </button>
          </div>
          
        </form>
      </div>
    </div>
  );
};

// Экспорт компонента для использования в других файлах
export default Login;