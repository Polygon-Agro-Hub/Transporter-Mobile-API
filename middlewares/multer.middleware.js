const multer = require("multer");
const path = require("path");

const storage = multer.memoryStorage();

const IMAGE_EXTS = /^(jpeg|jpg|png|heic|heif)$/i;
const IMAGE_MIMES =
  /^image\/(jpeg|jpg|png|heic|heif|heic-sequence|heif-sequence)$/i;

const DOCUMENT_EXTS = /^(jpeg|jpg|png|heic|heif|pdf)$/i;
const DOCUMENT_MIMES =
  /^(image\/(jpeg|jpg|png|heic|heif|heic-sequence|heif-sequence)|application\/(pdf|x-pdf))$/i;

function createUpload({ allowedExts, allowedMimes, errorMessage }) {
  return multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname || "").slice(1);
      const extname = allowedExts.test(ext);

      const isHeic = /^(heic|heif)$/i.test(ext);
      const normalizedMime = (file.mimetype || "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      const mimetype =
        allowedMimes.test(normalizedMime) ||
        ((normalizedMime === "application/octet-stream" || isHeic) && extname);

      if (extname && mimetype) {
        return cb(null, true);
      }
      return cb(new Error(errorMessage));
    },
  });
}

const upload = createUpload({
  allowedExts: IMAGE_EXTS,
  allowedMimes: IMAGE_MIMES,
  errorMessage: "Only .jpg, .jpeg, .png, and .heic files are allowed",
});

const uploadDocument = createUpload({
  allowedExts: DOCUMENT_EXTS,
  allowedMimes: DOCUMENT_MIMES,
  errorMessage: "Only .jpg, .jpeg, .png, .heic, and .pdf files are allowed",
});

module.exports = { upload, uploadDocument };
