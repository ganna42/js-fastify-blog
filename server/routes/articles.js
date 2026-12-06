// @ts-check

import { desc, eq } from "drizzle-orm";
import i18next from "i18next";
import { articles, comments } from "../../db/schema/index.js";
import { validateArticle } from "../validators/article.js";
import { validateComment } from "../validators/comment.js";

export default (app) => {
  const findArticle = async (id) => {
    const [article] = await app.db
      .select()
      .from(articles)
      .where(eq(articles.id, Number(id)))
      .limit(1);

    return article ?? null;
  };

  const findComments = async (id) =>
    app.db
      .select()
      .from(comments)
      .where(eq(comments.articleId, Number(id)))
      .orderBy(desc(comments.createdAt), desc(comments.id));

  const renderArticle = async (reply, id, extra = {}) => {
    const article = await findArticle(id);

    if (!article) {
      reply.callNotFound();
      return reply;
    }

    reply.render("articles/show", {
      article,
      comments: await findComments(id),
      comment: { author: "", content: "" },
      errors: [],
      ...extra,
    });

    return reply;
  };

  const updateArticle = async (req, reply) => {
    const { id } = req.params;
    const article = await findArticle(id);
    const { data, errors } = validateArticle(req.body.data);

    if (errors) {
      req.flash("error", i18next.t("views.article.edit.error"));
      reply.code(422);
      reply.render("articles/edit", { article: { ...article, ...req.body.data }, errors });
      return reply;
    }

    await app.db
      .update(articles)
      .set({ ...data, updatedAt: new Date().toISOString() })
      .where(eq(articles.id, Number(id)));

    req.flash("info", i18next.t("views.article.edit.success"));
    reply.redirect(app.reverse("articles"));
    return reply;
  };

  const destroyArticle = async (req, reply) => {
    const { id } = req.params;

    try {
      await app.db.delete(articles).where(eq(articles.id, Number(id)));
      req.flash("info", i18next.t("views.article.delete.success"));
    } catch (e) {
      console.log(e);
      req.flash("error", i18next.t("views.article.delete.error"));
    }

    reply.redirect(app.reverse("articles"));
    return reply;
  };

  app
    .get("/articles", { name: "articles" }, async (req, reply) => {
      reply.render("articles/index", { articles: await app.db.select().from(articles) });
      return reply;
    })
    .get("/articles/new", { name: "newArticle" }, (req, reply) => {
      reply.render("articles/new", { article: { title: "", content: "" } });
    })
    .post("/articles", async (req, reply) => {
      const { data, errors } = validateArticle(req.body.data);

      if (errors) {
        req.flash("error", i18next.t("views.article.create.error"));
        reply.code(422);
        reply.render("articles/new", { article: req.body.data ?? {}, errors });
        return reply;
      }

      await app.db.insert(articles).values(data);
      req.flash("info", i18next.t("views.article.create.success"));
      reply.redirect(app.reverse("articles"));
      return reply;
    })
    .get("/articles/:id", { name: "article" }, async (req, reply) => {
      await renderArticle(reply, req.params.id);
      return reply;
    })
    .post("/articles/:id/comments", { name: "articleComments" }, async (req, reply) => {
      const { id } = req.params;
      const article = await findArticle(id);

      if (!article) {
        reply.callNotFound();
        return reply;
      }

      const { data, errors } = validateComment(req.body?.data);

      if (errors) {
        req.flash("error", i18next.t("views.comments.create.error"));
        reply.code(422);
        await renderArticle(reply, id, {
          comment: req.body?.data ?? {},
          errors,
        });
        return reply;
      }

      await app.db.insert(comments).values({ articleId: Number(id), ...data });
      req.flash("info", i18next.t("views.comments.create.success"));
      reply.redirect(app.reverse("article", { id }));
      return reply;
    })
    .get("/articles/:id/edit", { name: "editArticle" }, async (req, reply) => {
      reply.render("articles/edit", { article: await findArticle(req.params.id) });
      return reply;
    })
    // HTML-форма умеет только GET и POST, поэтому PATCH и DELETE приходят
    // POST-запросом со скрытым полем `_method`. Разбирает его плагин
    // @hexlet/fastify-method-override, подключённый в plugin.js.
    .patch("/articles/:id", updateArticle)
    .delete("/articles/:id", destroyArticle);
};
