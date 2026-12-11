require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./src/config/db");
const path = require("path");
const cookieParser = require("cookie-parser");
const authRouter = require("./src/routes/auth.routes");
const newsRouter = require("./src/routes/news.routes");
const TagsRouter = require("./src/routes/tags.routes");
const categoryRouter = require("./src/routes/categories.routes");
const errorMiddleware = require("./src/middlewares/error.middleware");

const app = express();

const PORT = process.env.PORT || 5000;
app.use(cors());
app.use(express.json());
app.use(cookieParser());
app.use("/uploads", express.static(path.join(__dirname, "src", "uploads")));

app.use(authRouter);
app.use(newsRouter);
app.use(TagsRouter);
app.use(categoryRouter);
app.use(errorMiddleware)


connectDB();

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
