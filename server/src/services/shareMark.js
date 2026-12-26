// Мубодила ба Direct ё Story (R-043). Шумора ҳар дафъа зиёд мешавад, қайди тавсия барои як корбар як бор (R-068).
export async function markShare(tx, accountId, postId) {
  await tx.post.update({
    where: { id: postId },
    data: { shareCount: { increment: 1 } },
  });
  await tx.postShare.create({ data: { accountId, postId } });
  // Вақт нав мешавад, то мубодилаи баъди Reset боз хол диҳад (R-074).
  await tx.shareMark.upsert({
    where: { accountId_postId: { accountId, postId } },
    create: { accountId, postId },
    update: { createdAt: new Date() },
  });
}
