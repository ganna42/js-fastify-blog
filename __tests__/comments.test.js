// @ts-check

import { eq } from "drizzle-orm";
import fastify from "fastify";
import i18next from "i18next";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { articles, comments } from "../db/schema/index.js";
import init from "../server/plugin.js";

describe("comments", () => {
  let app;

  const createArticle = async (title = "Article for comments") => {
    const [article] = await app.db
      .insert(articles)
      .values({ title, content: `${title} content` })
      .returning();

    return article;
  };

  const findComments = async (articleId) =>
    app.db.select().from(comments).where(eq(comments.articleId, articleId));

  const postComment = async (articleId, data) =>
    app.inject({
      method: "POST",
      url: `/articles/${articleId}/comments`,
      payload: { data },
    });

  beforeAll(async () => {
    app = fastify({
      exposeHeadRoutes: false,
      logger: false,
    });
    await init(app);
  });

  afterEach(async () => {
    await i18next.changeLanguage("en");
  });

  afterAll(async () => {
    await app.close();
  });

  test("creates a comment and redirects to the article", async () => {
    const article = await createArticle();
    const response = await postComment(article.id, {
      author: "Alice",
      content: "Nice article",
    });

    expect(response.statusCode).toBe(302);
    expect(response.headers.location).toBe(`/articles/${article.id}`);

    const rows = await findComments(article.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      author: "Alice",
      content: "Nice article",
    });
  });

  test("shows the form and comments newest first", async () => {
    const article = await createArticle("Ordered article");
    await postComment(article.id, { author: "Alice", content: "First comment" });
    await postComment(article.id, { author: "Bob", content: "Second comment" });

    const response = await app.inject({
      method: "GET",
      url: `/articles/${article.id}`,
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).toContain("Comments");
    expect(response.body).toContain("Add comment");
    expect(response.body).toContain("Second comment");
    expect(response.body.indexOf("Bob")).toBeLessThan(response.body.indexOf("Alice"));
  });

  test("rejects empty fields with localized errors", async () => {
    const article = await createArticle();
    const response = await postComment(article.id, {
      author: "   ",
      content: "",
    });

    expect(response.statusCode).toBe(422);
    expect(response.body).toContain("Name is required");
    expect(response.body).toContain("Comment text is required");
    expect(await findComments(article.id)).toHaveLength(0);
  });

  test("renders Russian labels and validation messages", async () => {
    await i18next.changeLanguage("ru");

    const article = await createArticle("Русская статья");
    const page = await app.inject({
      method: "GET",
      url: `/articles/${article.id}`,
    });

    expect(page.body).toContain("Комментарии");
    expect(page.body).toContain("Добавить комментарий");

    const response = await postComment(article.id, {
      author: "",
      content: "",
    });

    expect(response.statusCode).toBe(422);
    expect(response.body).toContain("Укажите имя");
    expect(response.body).toContain("Введите текст комментария");
  });

  test("returns 404 for a comment on a missing article", async () => {
    const response = await postComment(999999, {
      author: "Alice",
      content: "Comment",
    });

    expect(response.statusCode).toBe(404);
  });

  test("deletes comments together with the article", async () => {
    const article = await createArticle("Article to delete");
    await postComment(article.id, { author: "Alice", content: "Comment" });

    await app.db.delete(articles).where(eq(articles.id, article.id));

    expect(await findComments(article.id)).toHaveLength(0);
  });
});
