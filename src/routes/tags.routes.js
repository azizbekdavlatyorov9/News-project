const Router = require("express");
const authenticate = require("../middlewares/authenticate");
const {
  getAllTags,
  getTagbySlug,
  addTag,
  updateTag,
  deleteTag,
} = require("../controllers/tags.controller");
const adminChecker = require("../middlewares/admin-checker");

const TagsRouter = Router();

TagsRouter.get("/get_all_tags", getAllTags);
TagsRouter.get("/get_one_tag/:id", getTagbySlug);
TagsRouter.post("/addTag", authenticate, adminChecker, addTag);
TagsRouter.put("/update_tag/:id", authenticate, adminChecker, updateTag);
TagsRouter.delete("/delete_tag/:id", authenticate, adminChecker, deleteTag);

module.exports = TagsRouter;
