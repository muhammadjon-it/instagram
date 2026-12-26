import {
  deleteDraft,
  downloadDraftFile,
  uploadOriginal,
  writeDraft,
  type Draft,
} from "@/features/posts/create/drafts";
import { readFile } from "@/features/posts/create/files";
import { useComposer } from "./composerStore";

export { deleteDraft };

// Ҳадҳои Story (008-AC3): 100 МБ, видео 60 сония.
export const LIMITS = { image: 100, video: 100, seconds: 60 };

export async function saveStoryDraft() {
  const {
    file,
    elements,
    audience,
    listId,
    aiLabel,
    boomerang,
    music,
    draftId,
    draftMediaId,
  } = useComposer.getState();
  if (!file) return;
  const mediaId =
    draftMediaId ??
    (await uploadOriginal("story", file.file, file.mimeType, file.durationMs));
  await writeDraft(
    draftId,
    "STORY",
    {
      name: file.file.name,
      elements,
      audience,
      listId,
      aiLabel,
      boomerang,
      music,
    },
    [mediaId],
  );
}

export async function openStoryDraft(draft: Draft) {
  const [media] = draft.media;
  const blob = await downloadDraftFile(media);
  const data = draft.data as { name: string };
  const file = await readFile(
    new File([blob], data.name, { type: media.mimeType }),
    LIMITS,
  );
  if ("code" in file) throw new Error("DRAFT_FILE");
  const { name: _, ...rest } = draft.data;
  useComposer.setState({
    ...rest,
    file,
    draftId: draft.id,
    draftMediaId: media.id,
    uploadId: null,
    uploadKey: crypto.randomUUID(),
    sent: false,
  });
}
