// Фотографии экспонатов после оцифровки.
//
// Как добавить:
// 1. Положите файлы в папку assets/photos/ (jpg, ширина 1600 px хватит).
//    Имя файла: номер экспоната и порядковый номер фото, например 105-1.jpg
// 2. Допишите строчку ниже, например:
//    '105': [require('../../assets/photos/105-1.jpg'), require('../../assets/photos/105-2.jpg')],
// 3. Сохраните файл, приложение пересоберётся само.
//
// Пока фото нет, вместо них показывается заглушка «Фото после оцифровки».

export const PHOTOS: Record<string, number[]> = {
  // '105': [require('../../assets/photos/105-1.jpg')],
};

export const MUSEUM_COVERS: Record<string, number> = {
  // tv: require('../../assets/photos/tv-cover.jpg'),
};
