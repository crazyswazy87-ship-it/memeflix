

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import "../../styles/ExternalLinkDialog.css"

type ExternalLinkDialogProps = {
  open: boolean;
  url: string;
  onCancel: () => void;
};

const ExternalLinkDialog = ({
  open,
  url,
  onCancel,
}: ExternalLinkDialogProps) => {
  const handleContinue = () => {
    if (!url) return;

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(url);
    } catch {
      onCancel();
      return;
    }

    if (!["https:", "http:"].includes(parsedUrl.protocol)) {
      onCancel();
      return;
    }

    window.open(parsedUrl.href, "_blank", "noopener,noreferrer");
    onCancel();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>You're about to leave Memeflix</DialogTitle>
          <DialogDescription>
            You're opening an external link. You'll be leaving Memeflix
            and visiting another platform. Make sure you trust the
            destination before continuing.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Stay on Memeflix
          </Button>

          <Button onClick={handleContinue} disabled={!url}>
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ExternalLinkDialog;