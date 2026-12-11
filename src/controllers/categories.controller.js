const Categories = require("../schema/categories.schema");
const slugify = require("slugify");
const News = require("../schema/news.schema");
const CustomErrorHandler = require("../error/error");

const getAllCategories = async (req, res, next) => {
  try {
    const categories = await Categories.find().sort("name");
    res.status(200).json({
      total: categories.length,
      data: categories,
    });
  } catch (error) {
    next(error);
  }
};

const getCategoryBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const category = await Categories.findOne({ slug });

    if (!category) {
      throw CustomErrorHandler.NotFound("Kategoriya topilmadi");
    }
    res.status(200).json({ data: category });
  } catch (error) {
    next(error);
  }
};

const addCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const existingCategory = await Categories.findOne({
      name: { $regex: `^${name.trim()}$`, $options: "i" },
    });

    if (existingCategory) {
      throw CustomErrorHandler.BadRequest(
        "Bu nomdagi kategoriya allaqachon bor",
      );
    }
    const slug = slugify(name.trim(), { lower: true, strict: true });

    const category = await Categories.create({
      name: name.trim(),
      slug,
      description: description ? description.trim() : undefined,
    });
    res.status(201).json({
      message: "Kategoriya muvaffaqiyatli yaratildi",
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;
    const category = await Categories.findById(id);
    if (!category) {
      throw CustomErrorHandler.NotFound("Kategoriya topilmadi");
    }
    if (name & name.trim()) {
      const duplicate = await Category.findOne({
        _id: { $ne: id },
        name: { $regex: `^{name.trim()}$`, $options: i },
      });
      if (duplicate) {
        throw CusromErrorHandler.BadRequest(
          "Bu nomdagi kateoriya allaqachon bor",
        );
      }
      category.name = name.trim();
      category.slug = slugify(name.trim(), { lower: true, strict: true });
    }
    if (description !== undefined) {
      category.description = description.trim();
    }
    await category.save();
    res.status(200).json({
      message: "Kategoriya yangilandi",
      data: category,
    });
  } catch (error) {
    next(error);
  }
};

const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const category = Categories.findById(id);
    if (!category) {
      throw CustomErrorHandler.NotFound("Kategoriya topilmadi");
    }
    const relatedNewsCount = await News.countDocuments({ category: id });
    if (relatedNewsCount > 0) {
      return res.status(409).json({
        message:
          "Bu kategoriyaga ${relatedNewsCount} ta yangilik biriktirilgan. Avval ularni boshqa kategoriyaga o'tkazing yoki o'chiring`",
      });
    }
    await Categories.findByIdAndDelete(id);
    res.status(200).json({
      message: "Kategoriya muvaffaqiyatli o'chirildi",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllCategories,
  getCategoryBySlug,
  addCategory,
  updateCategory,
  deleteCategory
}