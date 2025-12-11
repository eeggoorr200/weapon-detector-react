// Импорт React и необходимых хуков:
// useState - хук для управления состоянием внутри функционального компонента
// useEffect - хук для выполнения побочных эффектов (загрузка данных, подписки, таймеры)
import React, { useState, useEffect } from 'react';
// Импорт хука навигации из react-router-dom:
// Позволяет программно перенаправлять пользователя на другие страницы приложения
import { useNavigate } from 'react-router-dom';
// Импорт кастомного хука useAuth из контекста аутентификации:
// Этот хук предоставляет доступ к данным текущего пользователя и методам аутентификации
import { useAuth } from '../services/auth';
// Импорт настроенного экземпляра axios:
// api - это экземпляр axios с предварительно настроенным базовым URL, интерцепторами и заголовками
// Обрабатывает автоматическое добавление токена авторизации ко всем запросам
import api from '../services/api';
// Импорт компонента для отображения всплывающих сообщений:
import FlashMessage from './common/FlashMessage';

// Объявление функционального компонента UserView:
// Компонент представляет основную страницу для обычных пользователей
const UserView = () => {
  // Создание состояния для хранения списка заметок:
  // useState([]) - инициализирует состояние с пустым массивом
  // notes - переменная, содержащая текущее значение состояния (массив заметок)
  // setNotes - функция для обновления состояния заметок
  // Используется для хранения заметок, полученных с сервера
  const [notes, setNotes] = useState([]);
  // Состояние для текста новой заметки:
  // newNote - строка, содержащая текст новой заметки, которую пользователь вводит в форму
  // setNewNote - функция для обновления этого текста
  // Начальное значение - пустая строка
  const [newNote, setNewNote] = useState('');
  // Состояние для индикатора загрузки заметок:
  // loadingNotes - булево значение, указывающее, идет ли загрузка заметок с сервера
  // setLoadingNotes - функция для изменения этого состояния
  // Начальное значение true, потому что при монтировании компонента сразу начинается загрузка
  const [loadingNotes, setLoadingNotes] = useState(true);
  // Состояние для индикатора сохранения заметки:
  // savingNote - булево значение, указывающее, идет ли сохранение новой заметки на сервер
  // setSavingNote - функция для изменения этого состояния
  // Начальное значение false, так как изначально сохранение не выполняется
  const [savingNote, setSavingNote] = useState(false);
  // Состояния для управления всплывающими сообщениями:
  // flashMessage - текст сообщения, который будет показан пользователю
  // flashType - тип сообщения ('info', 'success', 'error', 'warning'), определяет стиль отображения
  // Начальные значения: пустая строка (сообщение не показывается) и 'info'
  const [flashMessage, setFlashMessage] = useState('');
  const [flashType, setFlashType] = useState('info');
  
  // Деструктуризация объекта, возвращаемого хуком useAuth:
  // user - объект с информацией о текущем пользователе (содержит username, role, token)
  // logout - функция для выхода из системы (очищает токен и данные пользователя)
  // Эти значения доступны благодаря AuthProvider, который оборачивает приложение
  const { user, logout } = useAuth();
  // Инициализация функции навигации:
  // navigate - функция, которую можно вызывать для перехода на другие страницы
  // Пример: navigate('/login') перенаправит на страницу входа
  const navigate = useNavigate();

  // Хук useEffect для выполнения побочных эффектов при монтировании компонента:
  // Первый аргумент - функция, которая выполнится после рендеринга компонента
  // Второй аргумент [] - массив зависимостей:
  // Пустой массив означает, что эффект выполнится только один раз после монтирования компонента
  // Если бы были зависимости, эффект выполнялся бы при их изменении
  // В данном случае при монтировании компонента вызывается функция loadNotes()
  useEffect(() => {
    loadNotes();
  }, []);

  // Функция для загрузки заметок с сервера:
  // Использует IIFE (Immediately Invoked Function Expression) с async/await
  // setLoadingNotes(true) - показывает индикатор загрузки
  // await api.get('/notes') - отправляет GET запрос на сервер для получения списка заметок
  // res.data - данные, возвращенные сервером
  // || [] - оператор "или" для предоставления пустого массива, если res.data undefined
  // В блоке catch обрабатываются ошибки сети или сервера
  // Блок finally выполняется всегда, снимая индикатор загрузки
  const loadNotes = () => {
    (async () => {
      try {
        setLoadingNotes(true);
        const res = await api.get('/notes');
        setNotes(res.data || []);
      } catch (err) {
        setFlashMessage('Не удалось загрузить заметки');
        setFlashType('error');
      } finally {
        setLoadingNotes(false);
      }
    })();
  };

  // Функция сохранения новой заметки:
  // e.preventDefault() - предотвращает стандартное поведение формы (перезагрузка страницы)
  // newNote.trim() - удаляет пробелы в начале и конце строки
  // Проверка if (!text) return; - если текст пустой, функция завершается
  // setSavingNote(true) - включает индикатор сохранения
  // await api.post('/notes', { text }) - отправляет POST запрос с текстом заметки
  // setNotes(prev => [res.data, ...(prev || [])]) - добавляет новую заметку в начало массива:
  // prev - предыдущее состояние массива заметок
  // res.data - новая заметка, возвращенная сервером (обычно с id и датой создания)
  // ...(prev || []) - spread оператор для добавления старых заметок
  // setNewNote('') - очищает поле ввода
  // Устанавливает сообщение об успехе или ошибке
  const saveNote = async (e) => {
    e.preventDefault();
    const text = newNote.trim();
    if (!text) return;
    try {
      setSavingNote(true);
      const res = await api.post('/notes', { text });
      setNotes(prev => [res.data, ...(prev || [])]);
      setNewNote('');
      setFlashMessage('Заметка сохранена');
      setFlashType('success');
    } catch (err) {
      setFlashMessage('Не удалось сохранить заметку');
      setFlashType('error');
    } finally {
      setSavingNote(false);
    }
  };

  // Функция удаления заметки:
  // window.confirm() - показывает диалоговое окно с подтверждением
  // await api.delete(/notes/${noteId}) - отправляет DELETE запрос для удаления заметки
  // setNotes(prev => (prev || []).filter(n => n.id !== noteId)) - фильтрует массив, удаляя заметку с указанным id
  // filter() создает новый массив с элементами, прошедшими проверку
  // n.id !== noteId - оставляет все заметки, кроме удаляемой
  const deleteNote = async (noteId) => {
    if (!window.confirm('Удалить эту заметку?')) return;
    
    try {
      await api.delete(`/notes/${noteId}`);
      setNotes(prev => (prev || []).filter(n => n.id !== noteId));
      setFlashMessage('Заметка удалена');
      setFlashType('success');
    } catch (err) {
      setFlashMessage('Не удалось удалить заметку');
      setFlashType('error');
    }
  };

  // Обработчик выхода из системы:
  // Вызывает функцию logout() из контекста аутентификации
  // Перенаправляет пользователя на страницу входа
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Обработчик перехода к странице детектирования:
  // Перенаправляет на маршрут /detect (страница с камерой и детектором)
  const handleGoToDetect = () => {
    navigate('/detect');
  };

  // Начало JSX разметки:
  // return возвращает JSX для рендеринга
  // div className="user-view"> - основной контейнер с CSS-классом
  // <h1> - главный заголовок приложения
  return (
    <div className="user-view">
      <h1>Weapon Detector</h1>

      {/* Компонент всплывающего сообщения:
          Передает текущее сообщение и его тип
          onClose={() => setFlashMessage('')} - при закрытии сообщения очищает его текст */}
      <FlashMessage 
        message={flashMessage} 
        type={flashType}
        onClose={() => setFlashMessage('')}
      />
      
      {/* Приветствие пользователя:
          user?.username - опциональная цепочка (optional chaining), предотвращает ошибку если user равен null или undefined */}
      <div className="card">
        <h2>Вы авторизованы как {user?.username}.</h2>
        
        {/* Левая колонка с чек-листом:
            className="card" - стилизованный контейнер
            style={{ marginBottom: 0 }} - inline стиль для удаления нижнего отступа
            <ul> - ненумерованный список с пунктами чек-листа */}
        <div className="two-col">
          <div className="card" style={{ marginBottom: 0 }}>
            <h3>Чек-лист перед запуском</h3>
            <ul className="checklist">
              <li>Перед началом работы наведите порядок на рабочем месте;</li>
              <li>Проверьте исправность камеры и освещение зоны обзора;</li>
              <li>Убедитесь, что доступ к оперативной связи под рукой;</li>
              <li>Проверьте исправность колонок и установите максимальную громкость на ПК;</li>
              <li>Только после этого можете начинать работу.</li>
            </ul>
          </div>
          
          {/* Форма для создания новой заметки:
              <form onSubmit={saveNote}> - при отправке формы вызывается saveNote
              <textarea> - многострочное текстовое поле
              value={newNote} - привязка к состоянию
              onChange={(e) => setNewNote(e.target.value)} - обновляет состояние при вводе
              rows="4" - высота текстового поля (4 строки)
              disabled={savingNote} - блокирует поле во время сохранения */}
          <div className="card" style={{ marginBottom: 0 }}>
            <h3>Общие заметки</h3>
            <form onSubmit={saveNote}>
              <textarea
                id="notes"
                placeholder="Оставьте заметку для себя или кого-то из ваших сменщиков"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                rows="4"
                disabled={savingNote}
              />
              {/* Кнопка отправки формы:
                  disabled={savingNote || !newNote.trim()} - блокируется если идет сохранение или текст пустой
                  Тернарный оператор меняет текст кнопки в зависимости от состояния */}
              <div className="actions">
                <button type="submit" disabled={savingNote || !newNote.trim()}>
                  {savingNote ? 'Сохранение...' : 'Сохранить заметку'}
                </button>
              </div>
            </form>
            {/* Предупреждение о публичности заметок:
                className="muted" - стиль для второстепенного текста (обычно серый цвет)
                id="notesStatus" - идентификатор для возможного CSS/JavaScript обращения */}
            <p className="muted" id="notesStatus">
              Заметки хранятся на сервере и видны всем!!!
            </p>
            {/* Список существующих заметок:
                Тернарные операторы для разных состояний:
                Если loadingNotes - показать "Загрузка..."
                Если массив пустой - показать "Заметок пока нет"
                Иначе - отрисовать список заметок
                notes.map(note => (...)) - преобразует массив заметок в массив JSX элементов
                key={note.id} - уникальный ключ для оптимизации рендеринга списка
                new Date(note.createdAt).toLocaleString() - форматирование даты в локальный формат
                Кнопка удаления с иконкой "×" (крестик) */}
            <div className="card" style={{ marginTop: 12 }}>
              <h4>Список заметок</h4>
              {loadingNotes ? (
                <p className="muted">Загрузка...</p>
              ) : (notes || []).length === 0 ? (
                <p className="muted">Заметок пока нет.</p>
              ) : (
                <ul className="notes-list">
                  {notes.map(note => (
                    <li key={note.id} className="note-item">
                      <div className="note-header">
                        <span className="pill">{note.author}</span>
                        <span className="muted">
                          {note.createdAt ? new Date(note.createdAt).toLocaleString() : ''}
                        </span>
                        <button
                          onClick={() => deleteNote(note.id)}
                          className="btn-danger btn-small"
                          title="Удалить заметку"
                        >
                          ×
                        </button>
                      </div>
                      <div className="note-text">{note.text}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
        
        {/* Панель действий внизу страницы:
            Две кнопки: выход из системы и переход к детектору
            className="btn-secondary" - дополнительный класс для стилизации кнопки выхода */}
        <div className="actions">
          <button onClick={handleLogout} className="btn-secondary">
            Выйти
          </button>
          <button onClick={handleGoToDetect}>
            Перейти к камере
          </button>
        </div>
      </div>
    </div>
  );
};

// Экспорт компонента по умолчанию:
export default UserView;