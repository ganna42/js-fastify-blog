// @ts-check

import { createInsertSchema } from "drizzle-zod";
import i18next from "i18next";
import { comments } from "../../db/schema/index.js";
import { formatErrors } from "./format-errors.js";

// Как и у статьи, схема выводится из таблицы. `trim` убирает пробелы по краям,
// а `min(1)` не даёт сохранить пустое имя или комментарий.
const commentSchema = createInsertSchema(comments, {
  author: (schema) => schema.trim().min(1),
  content: (schema) => schema.trim().min(1),
}).pick({ author: true, content: true });

const requiredMessageKeys = {
  author: "views.comments.errors.author.required",
  content: "views.comments.errors.content.required",
};

// Сообщения zod по умолчанию английские и не знают про i18n. Переводим их в
// момент валидации: модуль загружается до i18next.init(), поэтому вычислять
// перевод на верхнем уровне нельзя.
const getErrorMessage = (issue) => {
  const field = issue.path.join(".");
  const key =
    issue.code === "too_small" || issue.code === "invalid_type"
      ? (requiredMessageKeys[field] ?? "views.comments.errors.invalid")
      : "views.comments.errors.invalid";

  return i18next.t(key);
};

export const validateComment = (data) => {
  const result = commentSchema.safeParse(data ?? {});

  return result.success
    ? { data: result.data, errors: null }
    : { data: null, errors: formatErrors(result.error, getErrorMessage) };
};
