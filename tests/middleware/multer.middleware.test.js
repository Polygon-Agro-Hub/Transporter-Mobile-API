const { upload, uploadDocument } = require("../../middlewares/multer.middleware");

describe("multer.middleware fileFilter", () => {
  const runFilter = (middleware, file) =>
    new Promise((resolve) => {
      middleware.fileFilter({}, file, (err, accepted) => {
        resolve({ err, accepted: !!accepted });
      });
    });

  it("uploadDocument accepts PDF files with application/pdf and application/octet-stream", async () => {
    const resPdf = await runFilter(uploadDocument, {
      originalname: "bank-slip.pdf",
      mimetype: "application/pdf",
    });
    expect(resPdf.err).toBeNull();
    expect(resPdf.accepted).toBe(true);

    const resOctet = await runFilter(uploadDocument, {
      originalname: "bank-slip.PDF",
      mimetype: "application/octet-stream",
    });
    expect(resOctet.err).toBeNull();
    expect(resOctet.accepted).toBe(true);
  });

  it("uploadDocument accepts valid images and rejects unsupported files", async () => {
    const resJpg = await runFilter(uploadDocument, {
      originalname: "slip.jpg",
      mimetype: "image/jpeg",
    });
    expect(resJpg.err).toBeNull();
    expect(resJpg.accepted).toBe(true);

    const resHeic = await runFilter(uploadDocument, {
      originalname: "slip.heic",
      mimetype: "image/heic",
    });
    expect(resHeic.err).toBeNull();
    expect(resHeic.accepted).toBe(true);

    const resTxt = await runFilter(uploadDocument, {
      originalname: "notes.txt",
      mimetype: "text/plain",
    });
    expect(resTxt.accepted).toBe(false);
    expect(resTxt.err.message).toMatch(/\.pdf files are allowed/);
  });

  it("image-only upload continues to reject PDF files", async () => {
    const res = await runFilter(upload, {
      originalname: "avatar.pdf",
      mimetype: "application/pdf",
    });
    expect(res.accepted).toBe(false);
    expect(res.err.message).toMatch(/Only \.jpg, \.jpeg, \.png, and \.heic/);
  });
});
