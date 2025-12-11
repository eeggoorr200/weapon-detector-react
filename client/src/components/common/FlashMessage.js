// Импорт React и хуков:
// useState - для управления внутренним состоянием компонента
// useEffect - для выполнения побочных эффектов (таймеры, подписки)
import React, { useState, useEffect } from 'react';
// Импорт CSS-стилей для компонента FlashMessage
import './FlashMessage.css';

// Объявление функционального компонента FlashMessage:
// Получает props (свойства) через деструктуризацию:
// message - текст сообщения (обязательный)
// type - тип сообщения, по умолчанию 'info'
// duration - длительность показа в миллисекундах, по умолчанию 5000мс (5 секунд)
// onClose - callback-функция, вызываемая при закрытии сообщения
const FlashMessage = ({ message, type = 'info', duration = 5000, onClose }) => {
  // Состояние видимости сообщения:
  // visible - boolean значение, указывающее, видно ли сообщение
  // setVisible - функция для изменения состояния видимости
  // Начальное значение true - сообщение показывается сразу
  const [visible, setVisible] = useState(true);

  // Эффект для управления таймером автоматического закрытия:
  // Выполняется при изменении зависимостей
  useEffect(() => {
    // Проверка наличия сообщения:
    // Если сообщения нет, эффект прерывается
    if (!message) return;

    // Сброс видимости в true:
    // Гарантирует, что новое сообщение будет показано
    setVisible(true);

    // Проверка, нужно ли устанавливать таймер:
    // Если duration > 0, устанавливается таймер автоматического закрытия
    // Если duration = 0, сообщение не закрывается автоматически
    if (duration > 0) {
      // Установка таймера:
      // setTimeout - запускает функцию через указанное время
      // Через duration миллисекунд:
      // Скрывает сообщение (setVisible(false))
      // Вызывает callback onClose, если он передан
      const timer = setTimeout(() => {
        setVisible(false);
        onClose && onClose();
      }, duration);
      
      // Очистка таймера при размонтировании или изменении зависимостей:
      // Функция, возвращаемая из useEffect, выполняется перед следующим вызовом эффекта или при размонтировании
      // clearTimeout(timer) - отменяет таймер, предотвращая утечку памяти
      return () => clearTimeout(timer);
    }
  // Зависимости эффекта:
  // Эффект выполняется при изменении message, duration или onClose
  }, [message, duration, onClose]);

  // Условный рендеринг:
  // Если нет сообщения или сообщение невидимо - возвращает null (ничего не рендерит)
  if (!message || !visible) return null;

  // Определение CSS-класса в зависимости от типа сообщения:
  // Объект маппит тип сообщения на CSS-класс
  // [type] - получение значения по ключу (типу сообщения)
  // || 'flash-info' - fallback на 'flash-info', если тип не распознан
  const typeClass = {
    info: 'flash-info',
    success: 'flash-success',
    error: 'flash-error',
    warning: 'flash-warning'
  }[type] || 'flash-info';

  // Основной контейнер сообщения:
  // Динамически добавляет CSS-классы:
  // flash-message - базовый класс
  // ${typeClass} - класс в зависимости от типа (например, flash-success)
  return (
    <div className={`flash-message ${typeClass}`}>
      {/* Контейнер содержимого:
          Отображает текст сообщения из пропса message */}
      <div className="flash-content">
        {message}
        {/* Кнопка закрытия:
            className="flash-close" - стили для кнопки закрытия
            × - символ "умножения" (крестик) для закрытия
            При клике:
            Скрывает сообщение (setVisible(false))
            Вызывает callback onClose, если он передан */}
        <button className="flash-close" onClick={() => {
          setVisible(false);
          onClose && onClose();
        }}>
          ×
        </button>
      </div>
    </div>
  );
};

// Экспорт компонента по умолчанию
export default FlashMessage;