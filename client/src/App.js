// Импорт основной библиотеки React, которая необходима для создания компонентов и использования JSX.
import React from 'react';
// Импорт компонентов из библиотеки маршрутизации react-router-dom:
// BrowserRouter as Router - компонент для обработки маршрутизации в браузере (переименован для удобства)
// Routes - контейнер для всех маршрутов (заменяет старый Switch)
// Route - компонент для определения отдельных маршрутов
// Navigate - компонент для программного перенаправления на другие маршруты
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
// Импорт компонента Login, расположенного в файле ./components/Login.js
import Login from './components/Login';
// Импорт компонента UserView для отображения пользовательского интерфейса
import UserView from './components/UserView';
// Импорт компонента DetectView для интерфейса обнаружения (детектирования)
import DetectView from './components/DetectView';
// Импорт компонента AdminView для административной панели
import AdminView from './components/AdminView';
// Импорт компонента ProtectedRoute - кастомный компонент для защиты маршрутов, требующих авторизации
import ProtectedRoute from './components/common/ProtectedRoute';
// Импорт провайдера контекста аутентификации AuthProvider, который будет предоставлять данные об аутентификации всем дочерним компонентам
import { AuthProvider } from './services/auth';
// Импорт CSS-стилей для компонента App
import './App.css';

// Объявление функционального компонента App
function App() {
  // Начало возвращаемого JSX-кода компонента
  return (
    // Оборачивание всего приложения в компонент Router, который обеспечивает работу маршрутизации
    <Router>
      {/* Оборачивание приложения в AuthProvider, который будет предоставлять контекст аутентификации всем компонентам внутри */}
      <AuthProvider>
        {/* Создание основного контейнера div с CSS-классом app-container */}
        <div className="app-container">
          {/* Начало контейнера для определения всех маршрутов приложения */}
          <Routes>
            {/* Маршрут для страницы входа:
              path="/login" - URL-путь
              element={<Login />} - компонент, который будет отображаться при переходе по этому пути */}
            <Route path="/login" element={<Login />} />
            <Route path="/user" element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <UserView />
              </ProtectedRoute>
            } />
            {/* Защищенный маршрут для пользовательской страницы:
              path="/user" - URL-путь
              ProtectedRoute - обертка для защиты маршрута
              allowedRoles={['user', 'admin']} - роли, которым разрешен доступ
              <UserView /> - защищаемый компонент */}
            <Route path="/detect" element={
              <ProtectedRoute allowedRoles={['user', 'admin']}>
                <DetectView />
              </ProtectedRoute>
            } />
            {/* Защищенный маршрут для страницы обнаружения (аналогично предыдущему) */}
            <Route path="/admin" element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminView />
              </ProtectedRoute>
            } />
            {/* Защищенный маршрут для административной панели:
                allowedRoles={['admin']} - только пользователи с ролью 'admin' имеют доступ */}
            <Route path="/" element={<Navigate to="/login" />} />
          </Routes>
        </div>
      </AuthProvider>
    </Router>
  );
}

// Экспорт компонента App по умолчанию для использования в других файлах
export default App;