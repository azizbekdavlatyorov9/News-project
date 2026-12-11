const CustomErrorHandler = require("../error/error");
const newsSchema = require("../schema/news.schema");
const slugify = require("slugify");
const mongoose = require("mongoose");
const fileServices = require("../services/file.services");

const generateUniqueSlug = async (title, excludeId = null) => {
  let slug = slugify(title, {
    lower: true,
    strict: true,
    trim: true,
  });

  const filter = { slug };
  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const existingNews = await News.findOne(filter);
  if (existingNews) {
    slug = `${slug}-${Date.now()}`;
  }
  return slug;
};

const validateId = (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw CustomErrorHandler.BadRequest("Invalid ID format");
  }
};

const getAllNews = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 10,
      category,
      tag,
      search,
      sort = "-createdAt",
    } = req.query;

    const filter = {};

    if (category) {
      filter.category = category;
    }

    if (tag) {
      filter.tags = tag;
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { summary: { $regex: search, $options: "i" } },
        { content: { $regex: search, $options: "i" } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [news, total] = await Promise.all([
      newsSchema
        .find(filter)
        .populate("category", "name slug")
        .populate("tags", "name slug")
        .sort(sort)
        .skip(skip)
        .limit(limitNum),
      newsSchema.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum);
    res.status(200).json({
      success: true,
      pagination: {
        total,
        totalPages,
        currentPage: pageNum,
        limit: limitNum,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
      data: news,
    });
  } catch (error) {
    next(error);
  }
};

const search = async (req, res, next) => {
  try {
    const keyword = req.query.search;

    if (typeof keyword !== "string" || !keyword.trim()) {
      throw CustomErrorHandler.BadRequest("Search keyword is required");
    }

    const escapedKeyword = keyword
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const news = await newsSchema
      .find({
        status: "PUBLISHED",
        $or: [
          { title: { $regex: escapedKeyword, $options: "i" } },
          { description: { $regex: escapedKeyword, $options: "i" } },
        ],
      })
      .populate("author", "name")
      .populate("category", "name slug")
      .populate("tags", "name");

    res.status(200).json({
      success: true,
      count: news.length,
      data: news,
    });
  } catch (error) {
    next(error);
  }
};

const addNews = async (req, res, next) => {
  const uploadFilenames = (req.files || []).map((file) => file.filename);
  console.log("REQ.USER IN ADDNEWS:", req.user);
  try {
    const { title, description, category, tags } = req.body;
    const authorId = req.user?._id || req.user?.id;

    if (!authorId) {
      throw CustomErrorHandler.UnAuthorized("User not authenticated");
    }
    const images = (req.files || []).map((file) => ({
      url: `/uploads/images/${file.filename}`,
      filename: file.filename,
      mimetype: file.mimetype,
      size: file.size,
    }));
    if (!title || !description || !category || !tags) {
      throw CustomErrorHandler.BadRequest("All required fields are required");
    }

    let parsedTags = tags;
    if (typeof tags === "string") {
      try {
        parsedTags = JSON.parse(tags);
      } catch {
        parsedTags = tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean);
      }
    }

    let generatedSlug = slugify(title, { lower: true, strict: true });
    const existingNews = await newsSchema.findOne({ slug: generatedSlug });
    if (existingNews) {
      const randomCode = Math.random().toString(36).substring(2, 6);
      generatedSlug = `${generatedSlug}-${randomCode}`;
    }

    const isAdmin = req.user.role === "ADMIN";
    const status = isAdmin ? "PUBLISHED" : "PENDING";
    const publishedAt = isAdmin ? new Date() : null;

    await newsSchema.create({
      title,
      description,
      slug: generatedSlug,
      images,
      category,
      tags: parsedTags,
      author: authorId,
      status,
      publishedAt,
    });
    res.status(201).json({ message: "Added new" });
  } catch (error) {
    if (uploadFilenames.length > 0) {
      try {
        await FileServices.deleteFiles(uploadFilenames);
      } catch (cleanupError) {
        (console.error("Failed to cleanup uploaded files"), cleanupError);
      }
    }
    next(error);
  }
};
const getOneNew = async (req, res, next) => {
  try {
    const { id } = req.params;
    validateId(id);
    const filter = { _id:id}
    if(req.user?.role !== "ADMIN"){
      filter.status = "PUBLISHED"
    }
    const foundedNews = await newsSchema
      .findOne(filter)
      .populate("author", "name")
      .populate("category", "name slug")
      .populate("tags", "name");

    if (!foundedNews) {
      throw CustomErrorHandler.NotFound("New not found");
    }
    res.status(200).json({ data: foundedNews });
  } catch (error) {
    next(error);
  }
};
const updateNews = async (req, res, next) => {
  try {
    const { id } = req.params;
    validateId(id);

    const { title, description, category, tags } = req.body;

    const foundedNews = await newsSchema.findById(id);

    if (!foundedNews) {
      throw CustomErrorHandler.NotFound("News not found");
    }
    const currentUserId = (req.user?._id || req.user?.id) ?.toString()
    const isAdmin = req.user?.role === "ADMIN";
    const isOwner = foundedNews.author?.toString() === currentUserId

    if (!isAdmin && !isOwner) {
      throw CustomErrorHandler.Forbidden("You cannot update this news");
    }

    if (title !== undefined) {
      foundedNews.title = title;

      let generatedSlug = slugify(title, {
        lower: true,
        strict: true,
      });

      const existingNews = await newsSchema.findOne({
        slug: generatedSlug,
        _id: { $ne: id },
      });

      if (existingNews) {
        generatedSlug = `${generatedSlug}-${Date.now()}`;
      }

      foundedNews.slug = generatedSlug;
    }

    if (description !== undefined) {
      foundedNews.description = description;
    }

    if (category !== undefined) {
      foundedNews.category = category;
    }

    if (tags !== undefined) {
      let parsedTags = tags 
      if(typeof tags === "string") {
        try{
          parsedTags = JSON.parse(tags)
        }catch{
          parsedTags = tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean )
        }
      }
      foundedNews.tags = parsedTags
    }

    const newImages = (req.files || []).map((file) => ({
      url: `/uploads/images/${file.filename}`,
      filename: file.filename,
      mimetype: file.mimetype,
      size: file.size,
    }));

    if(newImages.length > 0) {
      foundedNews.images.push(...newImages)
    }

    if(isAdmin) {
      foundedNews.status = "PENDING";
      foundedNews.publishedAt = null;
      foundedNews.reviewedBy = undefined;
      foundedNews.reviewedAt = undefined;
      foundedNews.rejectReason = undefined;
    }

    await foundedNews.save();

    res.status(200).json({
      success: true,
      message: "News updated successfully",
      data: foundedNews,
    });
  } catch (error) {
    if(req.files?.length > 0) {
      try {
        await FileService.deleteFiles(req.files.map((file) => file.filename));
      }catch(cleanupError){
        console.error("Failed to cleanup uploaded files", cleanupError)
      }
    }

    next(error);
  }
};

const deleteNews = async (req, res, next) => {
  try {
    const { id } = req.params;
    validateId(id)

    const foundedNews = await newsSchema.findById(id);

    if (!foundedNews) {
      throw CustomErrorHandler.NotFound("New not found");
    }

    const currentUserId = (req.user?.id || req.user?.id)?.toString()
    const isAdmin = req.user?.role === "ADMIN"
    const isOwner = foundedNews.author?.toString() === currentUserId
    
    if(!isAdmin && !isOwner) {
      throw CustomErrorHandler.Forbidden("You cannot delete this news")
    }

    const filenames = (foundedNews.images || []
      .map((img) => img.filename)
      .filter(Boolean)
    )

    if(filenames.length > 0) {
      await fileServices.deleteFiles(filenames)
    }

    await newsSchema.findByIdAndDelete(id);

    res.status(200).json({ message: "Delete new" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllNews,
  getOneNew,
  addNews,
  updateNews,
  deleteNews,
  search
};
