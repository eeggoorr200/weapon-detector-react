/**
 * Основной серверный файл для системы обнаружения оружия
 * Этот сервер предоставляет REST API для:
 * 1. Аутентификации и управления пользователями
 * 2. Детекции объектов на изображениях через Roboflow API
 * 3. Управления заметками пользователей
 * 4. Администрирования системы
 * 
 * Сервер использует Express.js и работает с файлами JSON как с простой базой данных
 */

// ============================================
// ИНИЦИАЛИЗАЦИЯ И НАСТРОЙКА ПРИЛОЖЕНИЯ
// ============================================

/**
 * Загрузка переменных окружения из файла .env
 * 
 * Переменные окружения используются для:
 * - Хранения конфиденциальных данных (API ключи, секреты)
 * - Конфигурации сервера (порты, адреса)
 * - Настройки подключения к внешним сервисам
 * 
 * Файл .env должен находиться в корне проекта и содержать:
 * PORT=3001
 * ROBOFLOW_API_KEY=ваш_ключ
 * ROBOFLOW_DATASET_SLUG=имя_датасета
 * ROBOFLOW_VERSION=версия_модели
 */
require('dotenv').config();

/**
 * Импорт необходимых модулей
 * 
 * express - основной фреймворк для создания веб-сервера
 * axios - HTTP клиент для отправки запросов к внешним API
 * body-parser - middleware для обработки тела запросов
 * fs - модуль для работы с файловой системой
 * path - модуль для работы с путями файлов
 * crypto - модуль для криптографических операций (генерация UUID)
 * cors - middleware для обработки Cross-Origin Resource Sharing
 */
const express = require('express');
const axios = require('axios');
const bodyParser = require('body-parser');
const fs = require('fs').promises; // Используем Promise-based API для асинхронных операций
const path = require('path');
const { randomUUID } = require('crypto'); // Функция генерации уникальных идентификаторов
const cors = require('cors');

/**
 * Создание экземпляра Express приложения
 * 
 * Экземпляр app является основным объектом приложения,
 * к которому добавляются маршруты, middleware и настройки
 */
const app = express();

/**
 * Определение порта сервера
 * 
 * Приоритет портов:
 * 1. PORT из переменных окружения (если установлен)
 * 2. Порт по умолчанию 3001
 * 
 * Почему 3001? React dev сервер обычно использует порт 3000,
 * чтобы избежать конфликтов при локальной разработке
 */
const PORT = process.env.PORT || 3001;

/**
 * Определение путей к файлам данных
 * 
 * Используем path.join() для кросс-платформенной совместимости
 * __dirname - абсолютный путь к директории текущего файла
 * 
 * Структура хранения данных:
 * - data/users.json - пользователи системы (логины, пароли, роли)
 * - data/notes.json - заметки пользователей
 */
const USERS_FILE = path.join(__dirname, 'data', 'users.json');
const NOTES_FILE = path.join(__dirname, 'data', 'notes.json');

/**
 * Хранилище активных сессий пользователей
 * 
 * Используем Map для хранения пар "токен → данные пользователя"
 * 
 * Структура данных сессии:
 * {
 *   username: 'имя_пользователя',
 *   role: 'user' или 'admin'
 * }
 * 
 * ВНИМАНИЕ: В реальном production-приложении следует использовать:
 * - Redis для распределенного хранения сессий
 * - JWT токены с подписью
 * - Базу данных для persistent хранения сессий
 */
const sessions = new Map();

/**
 * Настройка подключения к Roboflow API
 * 
 * Roboflow - сервис для компьютерного зрения и детекции объектов
 * Конфигурация загружается из переменных окружения:
 */
const ROBOFLOW_API_KEY = process.env.ROBOFLOW_API_KEY;
const ROBOFLOW_DATASET_SLUG = process.env.ROBOFLOW_DATASET_SLUG; // Имя датасета (например: "weapon-detection")
const ROBOFLOW_VERSION = process.env.ROBOFLOW_VERSION; // Версия модели (например: "1")

/**
 * Формирование конечной точки (endpoint) для запросов к Roboflow
 * 
 * Шаблон URL: https://detect.roboflow.com/{датасет}/{версия}?api_key={ключ}
 * Пример: https://detect.roboflow.com/weapon-detection/1?api_key=ваш_ключ
 */
const ROBOFLOW_ENDPOINT = `https://detect.roboflow.com/${ROBOFLOW_DATASET_SLUG}/${ROBOFLOW_VERSION}?api_key=${ROBOFLOW_API_KEY}`;

/**
 * Флаг наличия полной конфигурации Roboflow
 * 
 * Проверяет, что все три обязательные переменные окружения установлены
 * Если не установлены, сервер будет работать в "mock mode" - возвращать тестовые данные
 */
const ROBOFLOW_CONFIGURED = Boolean(ROBOFLOW_API_KEY && ROBOFLOW_DATASET_SLUG && ROBOFLOW_VERSION);

// ============================================
// MIDDLEWARE - ПРОМЕЖУТОЧНЫЕ ОБРАБОТЧИКИ
// ============================================

/**
 * Middleware CORS (Cross-Origin Resource Sharing)
 * 
 * Разрешает запросы с других доменов (например, с React приложения на localhost:3000)
 * Без CORS браузер будет блокировать кросс-доменные запросы из соображений безопасности
 */
app.use(cors());

/**
 * Middleware для парсинга JSON в теле запроса
 * 
 * limit: '50mb' - позволяет принимать большие изображения в формате base64
 * Без этого ограничения Express отклонит большие запросы
 */
app.use(bodyParser.json({ limit: '50mb' }));

/**
 * Middleware для парсинга текстовых данных
 * 
 * type: 'text/*' - применяется только к запросам с content-type text/*
 * Используется для обработки base64 изображений, отправленных как plain text
 */
app.use(bodyParser.text({ limit: '50mb', type: 'text/*' }));

// ============================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ДЛЯ РАБОТЫ С ДАННЫМИ
// ============================================

/**
 * Чтение данных пользователей из файла
 * 
 * Алгоритм работы:
 * 1. Читаем файл users.json
 * 2. Проверяем, что файл не пустой
 * 3. Парсим JSON
 * 4. Если JSON поврежден - восстанавливаем файл
 * 
 * @returns {Promise<Array>} Массив объектов пользователей
 */
async function readUsers() {
  try {
    // Чтение файла с кодировкой UTF-8
    const data = await fs.readFile(USERS_FILE, 'utf-8');
    
    // Проверка на пустой файл
    if (!data || data.trim() === '') {
      return [];
    }
    
    // Парсинг JSON
    return JSON.parse(data);
  } catch (err) {
    console.error('Ошибка чтения файла пользователей:', err);
    
    // Если файл содержит некорректный JSON, восстанавливаем его
    if (err instanceof SyntaxError) {
      console.warn('Файл пользователей содержит некорректный JSON, сбрасываю к пустому массиву');
      await saveUsers([]); // Создаем новый корректный файл
      return [];
    }
    
    // Если другая ошибка - пробрасываем дальше
    throw err;
  }
}

/**
 * Сохранение данных пользователей в файл
 * 
 * @param {Array} users - Массив объектов пользователей для сохранения
 * @returns {Promise<void>}
 */
async function saveUsers(users) {
  // JSON.stringify с отступами для читаемости файла
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2));
}

/**
 * Очистка данных пользователя от конфиденциальной информации
 * 
 * Используется при отправке данных клиенту
 * Удаляет поле password из объекта пользователя
 * 
 * @param {Object} user - Объект пользователя
 * @returns {Object} Объект пользователя без поля password
 */
function sanitizeUser(user) {
  // Деструктуризация: извлекаем password, а остальные поля сохраняем в rest
  const { password, ...rest } = user;
  return rest;
}

/**
 * Чтение заметок из файла
 * 
 * @returns {Promise<Array>} Массив заметок
 */
async function readNotes() {
  const data = await fs.readFile(NOTES_FILE, 'utf-8');
  return JSON.parse(data);
}

/**
 * Сохранение заметок в файл
 * 
 * @param {Array} notes - Массив заметок для сохранения
 * @returns {Promise<void>}
 */
async function saveNotes(notes) {
  await fs.writeFile(NOTES_FILE, JSON.stringify(notes, null, 2));
}

// ============================================
// MIDDLEWARE ДЛЯ АУТЕНТИФИКАЦИИ И АВТОРИЗАЦИИ
// ============================================

/**
 * Middleware для проверки аутентификации пользователя
 * 
 * Проверяет наличие и валидность токена в заголовке Authorization
 * Если токен валиден, добавляет данные пользователя в объект запроса (req.user)
 * 
 * @param {Object} req - Объект запроса Express
 * @param {Object} res - Объект ответа Express
 * @param {Function} next - Функция для перехода к следующему middleware
 */
function requireAuth(req, res, next) {
  // Извлечение токена из заголовка Authorization
  // Формат: "Bearer ваш_токен_здесь"
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  
  // Проверка существования сессии по токену
  const session = token ? sessions.get(token) : null;
  
  if (!session) {
    // 401 Unauthorized - пользователь не предоставил валидные учетные данные
    return res.status(401).json({ error: 'Требуется авторизация' });
  }
  
  // Добавление данных пользователя в объект запроса
  req.user = session;
  next();
}

/**
 * Middleware для проверки прав администратора
 * 
 * Проверяет, что у аутентифицированного пользователя роль 'admin'
 * Используется для защиты административных маршрутов
 * 
 * @param {Object} req - Объект запроса Express
 * @param {Object} res - Объект ответа Express
 * @param {Function} next - Функция для перехода к следующему middleware
 */
function requireAdmin(req, res, next) {
  // Проверка роли пользователя
  // Оператор ?. (optional chaining) предотвращает ошибку, если req.user не определен
  if (req.user?.role !== 'admin') {
    // 403 Forbidden - пользователь авторизован, но не имеет необходимых прав
    return res.status(403).json({ error: 'Недостаточно прав' });
  }
  next();
}

// ============================================
// МАРШРУТЫ API - АУТЕНТИФИКАЦИЯ
// ============================================

/**
 * POST /api/login - Аутентификация пользователя
 * 
 * Принимает логин и пароль, проверяет их и создает сессию
 * 
 * Тело запроса должно содержать:
 * {
 *   "username": "имя_пользователя",
 *   "password": "пароль"
 * }
 */
app.post('/api/login', async (req, res) => {
  try {
    // Извлечение и очистка данных из тела запроса
    const username = (req.body?.username || '').trim();
    const password = (req.body?.password || '').trim();
    
    // Валидация входных данных
    if (!username || !password) {
      return res.status(400).json({ error: 'Не указаны учетные данные' });
    }
    
    // Поиск пользователя в базе данных
    const users = await readUsers();
    const found = users.find(u => u.username === username && u.password === password);
    
    if (!found) {
      return res.status(401).json({ error: 'Неверные учетные данные' });
    }
    
    // Создание новой сессии
    const token = randomUUID(); // Генерация уникального токена
    sessions.set(token, { 
      username: found.username, 
      role: found.role 
    });
    
    // Отправка успешного ответа
    res.json({
      token,
      username: found.username,
      role: found.role
    });
    
  } catch (err) {
    console.error('Ошибка входа:', err.message);
    res.status(500).json({ error: 'Ошибка при входе в систему' });
  }
});

/**
 * POST /api/logout - Выход из системы
 * 
 * Удаляет текущую сессию пользователя
 * Требует валидный токен авторизации
 */
app.post('/api/logout', requireAuth, (req, res) => {
  // Извлечение токена из заголовка
  const token = req.headers.authorization?.slice(7);
  
  // Удаление сессии из хранилища
  if (token) {
    sessions.delete(token);
  }
  
  res.json({ ok: true });
});

// ============================================
// МАРШРУТЫ API - УПРАВЛЕНИЕ ПОЛЬЗОВАТЕЛЯМИ (АДМИНИСТРИРОВАНИЕ)
// ============================================

/**
 * GET /api/users - Получение списка всех пользователей
 * 
 * Доступно только администраторам
 * Возвращает список пользователей без паролей
 */
app.get('/api/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const users = await readUsers();
    // Очищаем пароли перед отправкой клиенту
    res.json(users.map(sanitizeUser));
  } catch (err) {
    console.error('Ошибка GET /api/users:', err);
    res.status(500).json({ 
      error: 'Не удалось прочитать пользователей', 
      details: err.message 
    });
  }
});

/**
 * POST /api/users - Создание нового пользователя
 * 
 * Доступно только администраторам
 * 
 * Тело запроса должно содержать:
 * {
 *   "username": "новый_пользователь",
 *   "password": "пароль",
 *   "role": "user" или "admin"
 * }
 */
app.post('/api/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    // Извлечение и валидация данных
    const username = (req.body?.username || '').trim();
    const password = (req.body?.password || '').trim();
    const role = (req.body?.role || '').trim();
    
    if (!username || !password || !role) {
      return res.status(400).json({ error: 'Заполните все поля' });
    }
    
    // Проверка существования пользователя
    const users = await readUsers();
    if (users.find(u => u.username === username)) {
      // 409 Conflict - пользователь уже существует
      return res.status(409).json({ error: 'Пользователь уже существует' });
    }
    
    // Создание нового пользователя
    users.push({ username, password, role });
    await saveUsers(users);
    
    // 201 Created - успешное создание ресурса
    res.status(201).json(sanitizeUser({ username, password, role }));
    
  } catch (err) {
    console.error('Ошибка POST /api/users:', err);
    res.status(500).json({ 
      error: 'Не удалось добавить пользователя', 
      details: err.message 
    });
  }
});

/**
 * PUT /api/users/:username - Обновление данных пользователя
 * 
 * Доступно только администраторам
 * Можно обновить пароль и/или роль пользователя
 * 
 * Параметры URL: username - имя обновляемого пользователя
 * Тело запроса может содержать:
 * {
 *   "password": "новый_пароль",  // опционально
 *   "role": "новая_роль"         // опционально
 * }
 */
app.put('/api/users/:username', requireAuth, requireAdmin, async (req, res) => {
  try {
    const target = (req.params.username || '').trim();
    const password = (req.body?.password || '').trim();
    const role = (req.body?.role || '').trim();
    
    // Поиск пользователя
    const users = await readUsers();
    const user = users.find(u => u.username === target);
    
    if (!user) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    
    // Обновление полей (если они предоставлены)
    if (password) user.password = password;
    if (role) user.role = role;
    
    await saveUsers(users);
    res.json(sanitizeUser(user));
    
  } catch (err) {
    console.error('Ошибка PUT /api/users:', err);
    res.status(500).json({ 
      error: 'Не удалось обновить пользователя', 
      details: err.message 
    });
  }
});

/**
 * DELETE /api/users/:username - Удаление пользователя
 * 
 * Доступно только администраторам
 * 
 * Параметры URL: username - имя удаляемого пользователя
 */
app.delete('/api/users/:username', requireAuth, requireAdmin, async (req, res) => {
  try {
    const target = (req.params.username || '').trim();
    
    // Чтение и фильтрация пользователей
    let users = await readUsers();
    const before = users.length; // Количество до удаления
    
    // Фильтруем массив, исключая удаляемого пользователя
    users = users.filter(u => u.username !== target);
    
    // Проверяем, был ли пользователь найден и удален
    if (users.length === before) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    
    await saveUsers(users);
    res.json({ ok: true });
    
  } catch (err) {
    console.error('Ошибка DELETE /api/users:', err);
    res.status(500).json({ 
      error: 'Не удалось удалить пользователя', 
      details: err.message 
    });
  }
});

// ============================================
// МАРШРУТЫ API - УПРАВЛЕНИЕ ЗАМЕТКАМИ
// ============================================

/**
 * GET /api/notes - Получение всех заметок
 * 
 * Доступно всем аутентифицированным пользователям
 * Возвращает список всех заметок в системе
 */
app.get('/api/notes', requireAuth, async (req, res) => {
  try {
    const notes = await readNotes();
    res.json(notes);
  } catch (err) {
    res.status(500).json({ error: 'Не удалось прочитать заметки' });
  }
});

/**
 * POST /api/notes - Создание новой заметки
 * 
 * Доступно всем аутентифицированным пользователям
 * Автоматически добавляет информацию об авторе и времени создания
 * 
 * Тело запроса должно содержать:
 * {
 *   "text": "Текст заметки"
 * }
 */
app.post('/api/notes', requireAuth, async (req, res) => {
  try {
    const text = (req.body?.text || '').trim();
    
    if (!text) {
      return res.status(400).json({ error: 'Текст заметки не может быть пустым' });
    }
    
    const notes = await readNotes();
    
    // Создание объекта заметки
    const note = {
      id: randomUUID(),              // Уникальный идентификатор
      author: req.user.username,     // Автор из данных сессии
      text,                          // Текст заметки
      createdAt: new Date().toISOString(), // Время создания в ISO формате
    };
    
    // Добавляем заметку в начало массива (новые заметки первыми)
    notes.unshift(note);
    await saveNotes(notes);
    
    // 201 Created - успешное создание ресурса
    res.status(201).json(note);
    
  } catch (err) {
    console.error('Ошибка POST /api/notes:', err);
    res.status(500).json({ 
      error: 'Не удалось сохранить заметку', 
      details: err.message 
    });
  }
});

/**
 * DELETE /api/notes/:id - Удаление заметки
 * 
 * Доступно всем аутентифицированным пользователям
 * 
 * Параметры URL: id - уникальный идентификатор заметки
 */
app.delete('/api/notes/:id', requireAuth, async (req, res) => {
  try {
    const noteId = (req.params.id || '').trim();
    
    if (!noteId) {
      return res.status(400).json({ error: 'Не указан идентификатор заметки' });
    }
    
    const notes = await readNotes();
    const before = notes.length;
    
    // Фильтрация заметок
    const filtered = notes.filter(n => n.id !== noteId);
    
    if (filtered.length === before) {
      return res.status(404).json({ error: 'Заметка не найдена' });
    }
    
    await saveNotes(filtered);
    res.json({ ok: true });
    
  } catch (err) {
    console.error('Ошибка DELETE /api/notes:', err);
    res.status(500).json({ 
      error: 'Не удалось удалить заметку', 
      details: err.message 
    });
  }
});

// ============================================
// МАРШРУТЫ API - ДЕТЕКЦИЯ ОБЪЕКТОВ (ROBOFLOW)
// ============================================

/**
 * POST /api/detect - Детекция объектов на изображении
 * 
 * Доступно всем аутентифицированным пользователям
 * 
 * Принимает изображение в формате base64 и отправляет его в Roboflow API
 * для анализа и обнаружения объектов (оружия).
 * 
 * Тело запроса может содержать:
 * - Строку base64: "data:image/jpeg;base64,/9j/4AAQSkZJRg..."
 * - Объект: { "image": "base64_строка" }
 * 
 * Возвращает результаты детекции от Roboflow или тестовые данные,
 * если Roboflow не настроен.
 */
app.post('/api/detect', requireAuth, async (req, res) => {
  try {
    // Проверка конфигурации Roboflow
    if (!ROBOFLOW_CONFIGURED) {
      // Режим тестирования - возвращаем mock данные
      return res.json({
        predictions: [], // Пустой массив предсказаний
        mock: true,      // Флаг тестового режима
        message: 'Roboflow не настроен на сервере. Добавьте переменные окружения для реальной детекции.',
      });
    }
    
    // Извлечение изображения из тела запроса
    let body = req.body || '';
    
    // Поддержка двух форматов запроса:
    // 1. { "image": "base64_строка" }
    // 2. "base64_строка"
    if (typeof body === 'object' && body.image) {
      body = body.image;
    }
    
    // Очистка base64 строки от префикса "data:image/..."
    // Roboflow ожидает чистую base64 строку без MIME типа
    const cleaned = String(body).replace(/^data:image\/\w+;base64,/, '');
    
    if (!cleaned) {
      return res.status(400).json({ error: 'Не предоставлены данные изображения' });
    }
    
    // Отправка запроса к Roboflow API
    const rfRes = await axios.post(ROBOFLOW_ENDPOINT, cleaned, {
      headers: { 
        'Content-Type': 'text/plain' // Важно: Roboflow ожидает plain text
      },
      timeout: 20000, // Таймаут 20 секунд
    });
    
    // Возвращаем результат от Roboflow
    res.json(rfRes.data);
    
  } catch (err) {
    console.error('Ошибка детекции:', err?.response?.data || err.message);
    
    res.status(500).json({ 
      error: 'Ошибка при обработке изображения', 
      details: err?.response?.data || err.message 
    });
  }
});

// ============================================
// МАРШРУТЫ API - ВЫХОД ИЗ СИСТЕМЫ И HEALTH CHECK
// ============================================

/**
 * POST /api/logout - Выход пользователя из системы
 * 
 * Этот маршрут позволяет пользователю завершить сеанс работы.
 * При успешном выполнении удаляет сессию из хранилища на сервере,
 * делая токен недействительным для последующих запросов.
 * 
 * Процесс работы:
 * 1. Middleware requireAuth проверяет валидность токена
 * 2. Из заголовка Authorization извлекается токен сессии
 * 3. Токен удаляется из хранилища сессий (Map)
 * 4. Клиенту возвращается подтверждение успешного выхода
 * 
 * Особенности:
 * - Требует аутентификации (валидный Bearer токен)
 * - Удаляет только текущую сессию пользователя
 * - Не влияет на другие активные сессии того же пользователя
 * 
 * @header Authorization: Bearer {token} - Токен сессии для удаления
 */
app.post('/api/logout', requireAuth, (req, res) => {
  const token = req.headers.authorization?.slice(7);
  if (token) sessions.delete(token);
  res.json({ ok: true });
});

/**
 * GET /api/health - Проверка состояния и работоспособности сервера
 * 
 * Этот маршрут используется для мониторинга состояния сервера:
 * 1. Проверка доступности сервера (health check)
 * 2. Получение основной информации о конфигурации
 * 3. Мониторинг в системах оркестрации (Docker, Kubernetes)
 * 
 * Характеристики:
 * - Публичный маршрут (не требует аутентификации)
 * - Быстрый ответ (минимальная обработка)
 * - Возвращает статус системы и конфигурацию
 * - Используется load balancer'ами для проверки живучести
 */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});