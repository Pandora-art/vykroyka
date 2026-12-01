// Точка входа каталога: регистрирует все модели в реестре. Импортируется приложением (src/ui/main.js).
import { registerModels } from './registry.js';
import models from './models/index.js';

registerModels(models);
export default models;
