import { TemplateOptions } from "@/components/settings/pages/TemplateOptions";
import type { TemplateId } from "@/components/settings/pages/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Props = { open: boolean; onOpenChange: (open: boolean) => void; template: TemplateId; onSelectTemplate: (template: TemplateId) => void };

export function EditPageLayoutModal({ open, onOpenChange, template, onSelectTemplate }: Props) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="frosted max-h-[90vh] overflow-y-auto border-white/20 bg-black/35 backdrop-blur-md sm:max-w-xl">
      <DialogHeader><DialogTitle>Edit page layout</DialogTitle></DialogHeader>
      <TemplateOptions template={template} onTemplateChange={onSelectTemplate} />
    </DialogContent>
  </Dialog>;
}
