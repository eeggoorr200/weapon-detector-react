// Импорт React и хуков:
// useRef - создает мутируемую ссылку, сохраняющую значение между рендерами
// useState - для управления состоянием компонента
// useEffect - для побочных эффектов (подписки, таймеры)
// useCallback - мемоизация функций для оптимизации производительности
import React, { useRef, useState, useEffect, useCallback } from 'react';
// Импорт хука навигации для перехода между страницами
import { useNavigate } from 'react-router-dom';
// Импорт контекста аутентификации для доступа к данным пользователя
import { useAuth } from '../services/auth';
// Импорт настроенного экземпляра axios для API-запросов
import api from '../services/api';
// Импорт компонента для отображения всплывающих сообщений
import FlashMessage from './common/FlashMessage';

// Объявление функционального компонента для страницы детектирования
const DetectView = () => {
  // Создание ref для элемента <video>:
  // videoRef - ссылка на DOM-элемент видео
  // null - начальное значение, будет установлено после рендера
  // Позволяет напрямую обращаться к видеоэлементу без использования document.getElementById()
  const videoRef = useRef(null);
  // Ref для элемента <canvas>:
  // Для рисования рамок обнаруженных объектов поверх видео
  const canvasRef = useRef(null);
  // Состояние медиа-потока камеры:
  // Хранит объект MediaStream от getUserMedia()
  // null когда камера не активна
  const [stream, setStream] = useState(null);
  // Состояние активности детектирования:
  // false - детектирование остановлено
  // true - детектирование активно, идет отправка кадров на сервер
  const [isDetecting, setIsDetecting] = useState(false);
  // Счетчик обнаруженных объектов:
  // Отслеживает количество объектов, обнаруженных в текущем кадре
  const [detectionCount, setDetectionCount] = useState(0);
  // Текстовый статус для отображения пользователю:
  // Показывает текущее состояние системы
  const [status, setStatus] = useState('Ожидание');
  const [flashMessage, setFlashMessage] = useState('');
  // Состояния для всплывающих сообщений
  const [flashType, setFlashType] = useState('info');
  
  // Получение данных пользователя и функции выхода из контекста
  const { user, logout } = useAuth();
  // Инициализация функции навигации
  const navigate = useNavigate();
  // Ref для хранения ID интервала:
  // Сохраняет идентификатор setInterval для последующей очистки
  // Используется useRef потому что значение должно сохраняться между рендерами, но не должно вызывать перерендер при изменении
  const intervalRef = useRef(null);
  // Ref для времени последнего оповещения:
  // Хранит timestamp последнего воспроизведения звукового сигнала
  // Предотвращает слишком частые звуковые оповещения
  const lastAlertRef = useRef(0);
  // Ref для флага предупреждения о мок-режиме:
  // false - предупреждение еще не показывалось
  // true - предупреждение уже было показано
  // Предотвращает многократное показывание одного и того же предупреждения
  const mockWarnedRef = useRef(false);

  // Мемоизированная функция для установки всплывающих сообщений:
  // useCallback мемоизирует функцию, чтобы она не пересоздавалась при каждом рендере
  // Пустой массив зависимостей [] означает, что функция создается только один раз
  // Улучшает производительность, особенно при передаче функции в дочерние компоненты
  const setFlash = useCallback((message, type = 'info') => {
    setFlashMessage(message);
    setFlashType(type);
  }, []);

  // Функция для отрисовки обнаруженных объектов на canvas:
  // Принимает массив predictions - обнаруженные объекты
  // Мемоизирована с useCallback для оптимизации
  const drawPredictions = useCallback((predictions) => {
    // Проверка доступности элементов:
    // Если canvas или video не существуют, функция завершается
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    // Очистка canvas перед отрисовкой нового кадра:
    // getContext('2d') - получение контекста для 2D рисования
    // clearRect() - очищает указанную область (всю canvas в данном случае)
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Вычисление коэффициентов масштабирования:
    // Нужно потому что размеры видео и canvas могут отличаться
    // video.videoWidth || canvas.width - fallback если размеры видео недоступны
    // Коэффициенты переводят координаты из системы координат видео в систему координат canvas
    const ratioX = canvas.width / (video.videoWidth || canvas.width);
    const ratioY = canvas.height / (video.videoHeight || canvas.height);

    // Обработка каждого обнаруженного объекта:
    // p.x, p.y - координаты центра объекта
    // p.width, p.height - размеры объекта
    // (p.x - p.width / 2) - вычисление левой границы (x центра минус половина ширины)
    // Умножение на ratioX/Y - масштабирование к размеру canvas
    // count++ - увеличение счетчика объектов
    let count = 0;
    predictions.forEach(p => {
      const x = (p.x - p.width / 2) * ratioX;
      const y = (p.y - p.height / 2) * ratioY;
      const w = p.width * ratioX;
      const h = p.height * ratioY;
      
      // Рисование красной рамки вокруг объекта:
      // strokeStyle - цвет обводки
      // lineWidth - толщина линии
      // strokeRect() - рисует прямоугольник без заливки
      ctx.strokeStyle = 'red';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      
      // Добавление текстовой метки:
      // fillStyle - цвет заливки текста
      // font - шрифт текста
      // fillText() - рисует текст
      // ${p.class} - класс объекта (например, "pistol")
      // ${(p.confidence * 100).toFixed(1)}% - уверенность детекции в процентах с одним знаком после запятой
      ctx.fillStyle = 'red';
      ctx.font = '16px Arial';
      ctx.fillText(`${p.class} ${(p.confidence * 100).toFixed(1)}%`, x + 4, y + 18);
      
      count++;
    });

    // Обновление состояния и проверка звукового оповещения:
    // Обновляет счетчик и статус
    // Проверяет: если обнаружены объекты И прошло более 2 секунд с последнего оповещения
    // Date.now() - текущее время в миллисекундах
    // lastAlertRef.current - время последнего оповещения
    setDetectionCount(count);
    setStatus(`Обнаружено: ${count}`);

    if (count > 0 && Date.now() - lastAlertRef.current > 2000) {
      lastAlertRef.current = Date.now();
      playAlertSound();
    }
  }, []);

  // Функция воспроизведения звукового оповещения:
  // Создает новый объект Audio с путем к файлу /alert.mp3
  // volume = 0.9 - устанавливает громкость на 90%
  // .catch() обрабатывает ошибки воспроизведения (например, если файл не найден)
  const playAlertSound = () => {
    try {
      const audio = new Audio('/alert.mp3');
      audio.volume = 0.9; // Установка громкости (0.0 - 1.0)
      audio.play().catch(e => {
        console.log('Audio play failed:', e);
      });
    } catch (error) {
      console.log('Audio error:', error);
    }
  };

  // Функция синхронизации размеров canvas с видео:
  // Проверяет доступность элементов
  // Проверяет, установлены ли размеры видео
  // Если размеры canvas не совпадают с видео - обновляет их
  // Возвращает true если синхронизация успешна, false если нет
  const ensureCanvasSize = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return false;
    if (!video.videoWidth || !video.videoHeight) return false;
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
    return true;
  }, []);

  // Основная функция детектирования:
  // Создает временный canvas для захвата кадра с видео
  // drawImage() - копирует текущий кадр видео на canvas
  // toDataURL('image/jpeg', 0.7) - конвертирует canvas в base64 строку в формате JPEG с качеством 70%
  // Data URL формат: data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ...
  const detect = useCallback(async () => {
    if (!videoRef.current) return;

    try {
      if (!ensureCanvasSize()) return;

      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(videoRef.current, 0, 0);
      const dataURL = canvas.toDataURL('image/jpeg', 0.7);

      // Отправка кадра на сервер для анализа:
      // POST запрос на эндпоинт /detect
      // Передает dataURL как обычный текст
      // Сервер анализирует изображение с помощью YOLO/Roboflow
      const response = await api.post('/detect', dataURL, {
        headers: { 'Content-Type': 'text/plain' }
      });

      // Проверка мок-режима сервера:
      // Если сервер вернул mock: true, значит он работает без реального детектора
      // Показывает предупреждение только один раз (контролируется через mockWarnedRef)
      if (response.data?.mock && !mockWarnedRef.current) {
        mockWarnedRef.current = true;
        setStatus('Сервер без Roboflow (режим макета)');
        setFlash('Сервер запущен без ключей Roboflow, детекция отключена.', 'warning');
        return;
      }

      // Извлечение результатов и отрисовка:
      // Извлекает массив predictions из ответа сервера (поддерживает разные форматы ответа)
      // Вызывает drawPredictions() для отрисовки результатов
      // Обрабатывает ошибки запроса
      const predictions = response.data.predictions || response.data.data?.predictions || [];
      drawPredictions(predictions);
    } catch (error) {
      console.error('Detection error:', error);
      setFlash('Ошибка при детекции', 'error');
    }
  }, [drawPredictions, ensureCanvasSize, setStatus, setFlash]);

  // Запуск камеры пользователя:
  // getUserMedia() - Web API для доступа к медиа-устройствам
  // Запрашивает разрешение на доступ к камере
  // { video: { width: 1280, height: 720 } } - запрос видео в разрешении 720p
  // Сохраняет поток в состоянии
  const startCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 1280, height: 720 } 
      });
      setStream(mediaStream);
      
      // Привязка потока к видеоэлементу:
      // srcObject = mediaStream - привязывает медиа-поток к видеоэлементу
      // .play() пытается начать воспроизведение видео
      // Обрабатывает ошибки воспроизведения (например, если пользователь не нажал кнопку)
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        try {
          await videoRef.current.play();
        } catch (playError) {
          console.warn('Video play blocked:', playError);
        }
      }
      
      return mediaStream;
    } catch (error) {
      console.error('Camera error:', error);
      setFlash('Ошибка доступа к камере: ' + error.message, 'error');
      throw error;
    }
  }, []);

  // Ожидание готовности видео:
  // Проверяет readyState >= 2 - видео загружено достаточно для получения метаданных
  // Если видео не готово, создает Promise, который разрешится при событии onloadedmetadata
  // Таймаут 4 секунды для предотвращения вечного ожидания
  const waitForVideoReady = useCallback(() => {
    const video = videoRef.current;
    if (!video) return Promise.resolve();
    if (video.readyState >= 2 && video.videoWidth) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout waiting video metadata')), 4000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }, []);

  // Запуск процесса детектирования:
  // Проверяет авторизацию пользователя
  // Запускает камеру
  // Устанавливает статус "Запущено"
  // Ожидает готовности видео
  // Синхронизирует размеры canvas
  // Запускает интервал: каждые 700 мс вызывается detect()
  const startDetection = useCallback(async () => {
    if (!user) {
      setFlash('Сначала авторизуйтесь', 'error');
      return;
    }

    try {
      const mediaStream = await startCamera();
      setIsDetecting(true);
      setStatus('Запущено');

      await waitForVideoReady();
      ensureCanvasSize();

      intervalRef.current = setInterval(detect, 700);
    } catch (error) {
      setIsDetecting(false);
    }
  }, [user, startCamera, detect, ensureCanvasSize, waitForVideoReady]);

  // Остановка детектирования:
  // Останавливает интервал детектирования
  // Останавливает все треки медиа-потока (камеру)
  // Сбрасывает состояния
  // Очищает canvas
  const stopDetection = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }

    setIsDetecting(false);
    setDetectionCount(0);
    setStatus('Остановлено');

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
  }, [stream]);

  // Обработчик возврата на предыдущую страницу:
  // Останавливает детектирование перед переходом
  const handleBack = () => {
    stopDetection();
    navigate('/user');
  };

  // Обработчик выхода из системы:
  // Останавливает детектирование
  // Выполняет выход
  // Перенаправляет на страницу входа
  const handleLogout = async () => {
    stopDetection();
    await logout();
    navigate('/login');
  };

  // Эффект для очистки при размонтировании компонента:
  // Функция, возвращаемая из useEffect, выполняется при размонтировании компонента
  // Гарантирует, что камера и интервалы будут остановлены, даже если пользователь покинул страницу не нажав кнопку "Остановить"
  useEffect(() => {
    return () => {
      stopDetection();
    };
  }, [stopDetection]);

  // Основной контейнер с видео и canvas:
  // <video> элемент с атрибутами:
  // ref={videoRef} - привязка ref к элементу
  // autoPlay - автоматическое воспроизведение
  // muted - отключение звука (необходимо для автозапуска в некоторых браузерах)
  // playsInline - воспроизведение внутри страницы на мобильных устройствах
  // style={{ display: isDetecting ? 'block' : 'none' }} - скрывает видео когда детектирование не активно
  // <canvas ref={canvasRef}> - поверх видео для отрисовки рамок
  return (
    <div className="detect-view">
      <h1>Weapon Detector</h1>
      
      <FlashMessage 
        message={flashMessage} 
        type={flashType}
        onClose={() => setFlash('')}
      />

      <div className="card">
        <h2>Окно наблюдения</h2>
        <p className="muted">
          Сделайте звук громче, при обнаружении оружия прозвучит сигнал. Следите за рамками на экране.
        </p>
        
        <div className="detect-container">
          <video 
            ref={videoRef}
            autoPlay 
            muted 
            playsInline
            style={{ display: isDetecting ? 'block' : 'none' }}
          />
          <canvas ref={canvasRef} />
        </div>
        
        {/* Панель управления детектированием:
            Кнопка "Запустить" блокируется если детектирование уже идет или пользователь не авторизован
            Кнопка "Остановить" блокируется если детектирование не активно
            Отображение текущего статуса */}
        <div className="actions">
          <button 
            onClick={startDetection} 
            disabled={isDetecting || !user}
          >
            Запустить
          </button>
          <button 
            onClick={stopDetection} 
            disabled={!isDetecting}
            className="btn-secondary"
          >
            Остановить
          </button>
          <span id="status">{status}</span>
        </div>
        
        {/* Панель навигации:
            Кнопки для возврата на предыдущую страницу и выхода из системы */}
        <div className="actions">
          <button onClick={handleBack} className="btn-secondary">
            Назад
          </button>
          <button onClick={handleLogout} className="btn-secondary">
            Выйти
          </button>
        </div>
      </div>
    </div>
  );
};

// Экспорт компонента
export default DetectView;