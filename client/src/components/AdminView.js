// Импорт React и хуков для управления состоянием и побочными эффектами
import React, { useState, useEffect } from 'react';
// Импорт хука useNavigate для программной навигации между страницами
import { useNavigate } from 'react-router-dom';
// Импорт контекста аутентификации для доступа к функции выхода
import { useAuth } from '../services/auth';
// Импорт настроенного экземпляра axios для API-запросов
import api from '../services/api';
// Импорт компонента для отображения всплывающих сообщений
import FlashMessage from './common/FlashMessage';

// Объявление функционального компонента AdminView
const AdminView = () => {
  // Состояние списка пользователей:
  // users - массив пользователей, полученных с сервера
  // setUsers - функция для обновления списка
  // Начальное значение - пустой массив []
  const [users, setUsers] = useState([]);
  // Состояние загрузки:
  // loading - флаг, указывающий на выполнение запроса к серверу
  // Начальное значение true (загрузка при монтировании)
  const [loading, setLoading] = useState(true);
  // Состояния для всплывающих сообщений:
  // flashMessage - текст сообщения
  // flashType - тип сообщения (success, error, warning, info)
  const [flashMessage, setFlashMessage] = useState('');
  const [flashType, setFlashType] = useState('info');
  
  // Состояние для создания нового пользователя:
  // Объект с полями для формы добавления
  // Роль по умолчанию 'user'
  const [newUser, setNewUser] = useState({
    username: '',
    password: '',
    role: 'user'
  });
  
  // Состояние для редактирования пользователя:
  // Объект с полями для формы обновления
  // Поля могут быть пустыми (кроме username при отправке)
  const [editUser, setEditUser] = useState({
    username: '',
    password: '',
    role: ''
  });
  
  // Получение функции logout из контекста аутентификации
  const { logout } = useAuth();
  // Инициализация навигации
  const navigate = useNavigate();

  // Вспомогательная функция для установки сообщений
  const setFlash = (message, type = 'info') => {
    setFlashMessage(message);
    setFlashType(type);
  };

  // Эффект при монтировании компонента:
  // Вызывает fetchUsers() один раз при загрузке компонента
  // Пустой массив зависимостей [] означает выполнение только при монтировании
  useEffect(() => {
    fetchUsers();
  }, []);

  // Функция загрузки списка пользователей:
  // Отправляет GET запрос на /users
  // При успехе обновляет состояние users и очищает сообщения
  // При ошибке показывает сообщение об ошибке, но не перенаправляет (чтобы отличать ошибки 401 от 500)
  // В любом случае снимает индикатор загрузки
  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await api.get('/users');
      setUsers(response.data);
      setFlash('', 'info');
    } catch (error) {
      const errorMsg = error.response?.data?.error || error.message || 'Неизвестная ошибка';
      setFlash(`Ошибка загрузки пользователей: ${errorMsg}`, 'error');
      // Не редиректим при ошибке 500 - это проблема сервера, не авторизации
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  // Обработчик создания пользователя:
  // Отправляет POST запрос с данными нового пользователя
  // Очищает форму после успешного создания
  // Через 300 мс обновляет список пользователей (асинхронно)
  // Обрабатывает ошибки с детальным сообщением
  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        username: newUser.username.trim(),
        password: newUser.password.trim(),
        role: newUser.role.trim(),
      };
      await api.post('/users', payload);
      setFlash('Пользователь создан', 'success');
      setNewUser({ username: '', password: '', role: 'user' });
      // Обновляем список после небольшой задержки
      setTimeout(() => fetchUsers(), 300);
    } catch (error) {
      const errorMsg = error.response?.data?.error || error.message || 'Неизвестная ошибка';
      setFlash(`Ошибка создания: ${errorMsg}`, 'error');
      console.error('Failed to add user:', error);
    }
  };

  // Обработчик обновления пользователя:
  // Проверяет, что указан username
  // Создает payload только с заполненными полями
  // Проверяет, что есть что обновлять
  // Отправляет PUT запрос с обновленными данными
  // encodeURIComponent(username) - безопасное кодирование для URL
  const handleUpdateUser = async (e) => {
    e.preventDefault();
    const username = editUser.username.trim();
    const password = editUser.password.trim();
    const role = editUser.role.trim();

    if (!username) {
      setFlash('Введите логин пользователя', 'error');
      return;
    }

    const payload = {};
    if (password) payload.password = password;
    if (role) payload.role = role;

    if (Object.keys(payload).length === 0) {
      setFlash('Нечего обновлять', 'error');
      return;
    }

    try {
      await api.put(`/users/${encodeURIComponent(username)}`, payload);
      setFlash('Изменения сохранены', 'success');
      setEditUser({ username: '', password: '', role: '' });
      // Обновляем список после небольшой задержки
      setTimeout(() => fetchUsers(), 300);
    } catch (error) {
      const errorMsg = error.response?.data?.error || error.message || 'Неизвестная ошибка';
      setFlash(`Ошибка обновления: ${errorMsg}`, 'error');
      console.error('Failed to update user:', error);
    }
  };

  // Обработчик удаления пользователя:
  // Запрашивает подтверждение через window.confirm
  // Отправляет DELETE запрос для удаления пользователя
  // Обновляет список после удаления
  const handleDeleteUser = async (username) => {
    if (!window.confirm(`Удалить пользователя ${username}?`)) return;

    try {
      await api.delete(`/users/${encodeURIComponent(username)}`);
      setFlash('Пользователь удалён', 'success');
      // Обновляем список после небольшой задержки
      setTimeout(() => fetchUsers(), 300);
    } catch (error) {
      const errorMsg = error.response?.data?.error || error.message || 'Неизвестная ошибка';
      setFlash(`Ошибка удаления: ${errorMsg}`, 'error');
      console.error('Failed to delete user:', error);
    }
  };

  // Обработчик выхода из системы:
  // Вызывает функцию logout из контекста
  // Перенаправляет на страницу входа
  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  // Основной контейнер и заголовок:
  return (
    <div className="admin-view">
      <h1>Weapon Detector</h1>
      
      {/* Компонент FlashMessage для отображения сообщений */}
      <FlashMessage 
        message={flashMessage} 
        type={flashType}
        onClose={() => setFlash('')}
      />

      {/* Информационная карточка: */}
      <div className="card">
        <h2>Управление пользователями</h2>
        <p className="muted">
          Все пароли хранятся в файле users.json на сервере.
        </p>
        
        {/* Панель действий:
            Кнопка обновления списка (блокируется при загрузке)
            Кнопка выхода */}
        <div className="actions">
          <button onClick={fetchUsers} disabled={loading}>
            Обновить список
          </button>
          <button onClick={handleLogout} className="btn-secondary">
            Выйти
          </button>
        </div>

        {/* Таблица пользователей:
            Показывает индикатор загрузки, сообщение "Нет пользователей" или список
            Для каждого пользователя отображает логин, роль и кнопку удаления
            colSpan="3" - объединение ячеек для полноширинных сообщений
            key={user.username} - уникальный ключ для React-списка */}
        <table className="table">
          <thead>
            <tr>
              <th>Логин</th>
              <th>Роль</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="3">Загрузка...</td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan="3">Нет пользователей</td>
              </tr>
            ) : (
              users.map(user => (
                <tr key={user.username}>
                  <td>{user.username}</td>
                  <td>
                    <span className="pill">{user.role}</span>
                  </td>
                  <td>
                    <button 
                      onClick={() => handleDeleteUser(user.username)}
                      className="btn-danger"
                    >
                      Удалить
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Форма создания пользователя:
          Поля логина, пароля и выбора роли
          {...newUser, username: e.target.value} - обновление только одного поля в объекте состояния */}
      <div className="two-col">
        <div className="card">
          <h3>Создать пользователя</h3>
          <form onSubmit={handleAddUser}>
            <label>Логин</label>
            <input
              type="text"
              value={newUser.username}
              onChange={(e) => setNewUser({...newUser, username: e.target.value})}
              required
              placeholder="Введите логин"
            />
            
            <label>Пароль</label>
            <input
              type="password"
              value={newUser.password}
              onChange={(e) => setNewUser({...newUser, password: e.target.value})}
              required
              placeholder="Введите пароль"
            />
            
            <label>Роль</label>
            <select
              value={newUser.role}
              onChange={(e) => setNewUser({...newUser, role: e.target.value})}
              required
            >
              <option value="user">user</option>
              <option value="admin">admin</option>
            </select>
            
            <div className="actions">
              <button type="submit">
                Создать
              </button>
            </div>
          </form>
        </div>

        {/* Форма обновления пользователя:
            Поле для указания пользователя
            Опциональное поле для нового пароля
            Выпадающий список с опцией "Без изменений" */}
        <div className="card">
          <h3>Обновить роль/пароль</h3>
          <form onSubmit={handleUpdateUser}>
            <label>Логин пользователя для редактирования</label>
            <input
              type="text"
              value={editUser.username}
              onChange={(e) => setEditUser({...editUser, username: e.target.value})}
              required
              placeholder="Введите логин пользователя"
            />
            
            <label>Новый пароль (необязательно)</label>
            <input
              type="password"
              value={editUser.password}
              onChange={(e) => setEditUser({...editUser, password: e.target.value})}
              placeholder="Оставьте пустым, чтобы не менять"
            />
            
            <label>Роль</label>
            <select
              value={editUser.role}
              onChange={(e) => setEditUser({...editUser, role: e.target.value})}
            >
              <option value="">Без изменений</option>
              <option value="user">user</option>
              <option value="admin">admin</option>
            </select>
            
            <div className="actions">
              <button type="submit">
                Обновить
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// Экспорт компонента
export default AdminView;