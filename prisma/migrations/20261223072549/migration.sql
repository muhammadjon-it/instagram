-- Reconciles the implicit many-to-many relation between Media and Post.
CREATE TABLE "_MediaToPost" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_MediaToPost_AB_pkey" PRIMARY KEY ("A","B")
);

CREATE INDEX "_MediaToPost_B_index" ON "_MediaToPost"("B");

ALTER TABLE "_MediaToPost"
  ADD CONSTRAINT "_MediaToPost_A_fkey" FOREIGN KEY ("A") REFERENCES "Media"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "_MediaToPost"
  ADD CONSTRAINT "_MediaToPost_B_fkey" FOREIGN KEY ("B") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;
