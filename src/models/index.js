// Сборка всех моделей. Каждое семейство лежит в своём файле и экспортирует массив определений.
import skirts from './skirts.js';
import trousers from './trousers.js';
import tops from './tops.js';
import dresses from './dresses.js';
import medical from './medical.js';
import outerwear from './outerwear.js';
import menswear from './menswear.js';
import kids from './kids.js';
import home from './home.js';
import underwear from './underwear.js';
import interior from './interior.js';
import pillows from './pillows.js';
import leather from './leather.js';
import toolbelts from './toolbelts.js';
import accessories from './accessories.js';
import toys from './toys.js';
import pets from './pets.js';
import newModels from './new-models.js';

export default [
  ...skirts,
  ...trousers,
  ...tops,
  ...dresses,
  ...medical,
  ...outerwear,
  ...menswear,
  ...kids,
  ...home,
  ...underwear,
  ...accessories,
  ...toolbelts,
  ...interior,
  ...pillows,
  ...leather,
  ...toys,
  ...pets,
  ...newModels,
];
