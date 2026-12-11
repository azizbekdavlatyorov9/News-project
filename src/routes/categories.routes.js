const Router = require("express");
const {
  getAllCategories,
  getCategoryBySlug,
  addCategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/categories.controller");
const authenticate = require("../middlewares/authenticate");
const adminChecker = require("../middlewares/admin-checker");

const categoryRouter = Router();

categoryRouter.get("/get_all_categories", getAllCategories);
categoryRouter.get("/get_one_category/:id", getCategoryBySlug);
categoryRouter.post("/add_category", authenticate, adminChecker, addCategory);
categoryRouter.put(
  "/update_category/:id",
  authenticate,
  adminChecker,
  updateCategory,
);
categoryRouter.delete(
  "/delete_category/:id",
  authenticate,
  adminChecker,
  deleteCategory,
);

module.exports = categoryRouter;
