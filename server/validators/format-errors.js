// @ts-check

/**
 * Приводит ошибки zod к виду, который ожидают шаблоны: массив объектов
 * `{ path, message }`. Ровно так выглядели ошибки Sequelize, и миксины форм
 * группируют их по `path`.
 *
 * `getMessage` позволяет заменить сообщение zod на локализованное, не меняя
 * форму ошибки для шаблонов.
 */
export const formatErrors = (error, getMessage = (issue) => issue.message) =>
  error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: getMessage(issue),
  }));
