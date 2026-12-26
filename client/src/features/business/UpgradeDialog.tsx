"use client";

import {
  ArrowLeft,
  ChartNoAxesColumn,
  Contact as ContactIcon,
  Tag,
  Undo2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FormError } from "@/features/auth/FormError";
import { ChoiceGroup } from "@/features/settings/ChoiceGroup";
import { useT } from "@/shared/i18n/LocaleProvider";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent } from "@/shared/ui/dialog";
import { startProgress } from "@/shared/ui/NavProgress";
import { showToast } from "@/shared/ui/toast";
import { useSaveBusiness, type Business, type Category } from "./api";
import { FIELDS, toBody, toContact, wrongFields } from "./contact";
import { ContactFields } from "./ContactFields";

const STEPS = ["features", "category", "contact", "confirm"] as const;
const ICONS = [ChartNoAxesColumn, Tag, ContactIcon, Undo2];

// Гузариш ба Business. То тасдиқи охирин ҳеҷ чиз сабт намешавад, бастан ҳисобро иваз намекунад (011-AC2, AC4).
export function UpgradeDialog({
  business,
  onClose,
}: {
  business: Business;
  onClose: () => void;
}) {
  const t = useT();
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [category, setCategory] = useState<Category | null>(business.category);
  const [contact, setContact] = useState(() => toContact(business));
  const [checked, setChecked] = useState(false);
  const save = useSaveBusiness();
  const body = useRef<HTMLDivElement>(null);
  const step = STEPS[index];
  const isPrivate = business.visibility === "PRIVATE";
  const fieldErrors = save.error?.fieldErrors;
  const wrong = checked
    ? FIELDS.filter(
        (field) => wrongFields(contact).includes(field) || fieldErrors?.[field],
      )
    : [];
  // Ҳар қадам аз боло сар мешавад ва экранхон номи онро мехонад.
  useEffect(() => {
    if (index) body.current?.focus();
  }, [index]);

  const next = () => {
    if (step === "contact") {
      setChecked(true);
      if (wrongFields(contact).length) return;
    }
    save.reset();
    setIndex(index + 1);
  };
  const confirm = () =>
    save.mutate(
      {
        method: "POST",
        body: {
          category,
          ...toBody(contact),
          ...(isPrivate && { makePublic: true }),
        },
      },
      {
        onSuccess() {
          showToast(t.business.switched);
          startProgress("/business");
          router.push("/business");
        },
        onError(error) {
          if (FIELDS.some((field) => error.fieldErrors?.[field]))
            setIndex(STEPS.indexOf("contact"));
        },
      },
    );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent title={t.business.steps[step]} className="md:w-[440px]">
        <div
          ref={body}
          tabIndex={-1}
          aria-label={t.business.steps[step]}
          role="group"
          className="flex flex-col gap-5 p-5 outline-none"
        >
          {step === "features" && (
            <ul className="flex flex-col gap-4">
              {t.business.features.map(([title, hint], i) => {
                const Icon = ICONS[i];
                return (
                  <li key={title} className="flex items-center gap-4">
                    <Icon className="size-6 shrink-0" aria-hidden="true" />
                    <span className="text-sm">
                      <span className="block font-semibold">{title}</span>
                      <span className="block text-muted">{hint}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {step === "category" && (
            <CategoryChoice value={category} onChange={setCategory} />
          )}
          {step === "contact" && (
            <ContactFields
              contact={contact}
              wrong={wrong}
              onChange={setContact}
            />
          )}
          {step === "confirm" && (
            <div className="flex flex-col gap-3 text-sm">
              <p className="text-center text-muted">{t.business.confirmHint}</p>
              {isPrivate && (
                <p
                  role="alert"
                  className="rounded-xl border border-line bg-surface p-4"
                >
                  {t.business.privateWarning}
                </p>
              )}
              <FormError
                error={save.error}
                pending={save.isPending}
                onRetry={confirm}
              />
            </div>
          )}
        </div>
        <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-popover p-4">
          {step === "confirm" ? (
            <>
              <Button
                size="profile"
                className="h-auto min-h-11 py-2"
                pending={save.isPending}
                onClick={confirm}
              >
                {isPrivate ? t.business.makePublic : t.business.switch}
              </Button>
              <Button size="profile" variant="secondary" onClick={onClose}>
                {t.profile.cancel}
              </Button>
            </>
          ) : (
            <Button
              size="profile"
              disabled={step === "category" && !category}
              onClick={next}
            >
              {t.business.next}
            </Button>
          )}
          <p role="status" className="text-center text-xs text-muted">
            {t.business.step(index + 1, STEPS.length)}
          </p>
        </div>
        {index > 0 && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-1.5 left-2"
            aria-label={t.common.back}
            disabled={save.isPending}
            onClick={() => setIndex(index - 1)}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

function CategoryChoice({
  value,
  onChange,
}: {
  value: Category | null;
  onChange: (category: Category) => void;
}) {
  const t = useT();
  return (
    <ChoiceGroup
      legend={t.business.category}
      value={value}
      options={Object.entries(t.business.categories).map(([id, label]) => ({
        value: id as Category,
        label,
      }))}
      onChange={onChange}
    />
  );
}
