import { useState } from "react";
import { Download, Share, PlusSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { usePWAInstall } from "@/hooks/usePWAInstall";
import { cn } from "@/lib/utils";

interface PWAInstallButtonProps {
  variant?: "button" | "menu-item" | "mobile-row";
  className?: string;
  onAction?: () => void;
}

export function PWAInstallButton({
  variant = "button",
  className,
  onAction,
}: PWAInstallButtonProps) {
  const { canInstall, isIOS, hasNativePrompt, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!canInstall) return null;

  const handleClick = async () => {
    if (hasNativePrompt) {
      await promptInstall();
      onAction?.();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === "mobile-row" ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={cn(
            "w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-foreground/80 hover:text-foreground hover:bg-accent/70 min-h-[44px] text-left",
            className
          )}
        >
          <Download className="h-4 w-4 shrink-0 text-primary" />
          <span>Install App</span>
        </button>
      ) : variant === "menu-item" ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={cn(
            "w-full flex items-start gap-3 rounded-lg p-2.5 text-left hover:bg-accent/70 transition-colors cursor-pointer",
            className
          )}
        >
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-primary">
            <Download className="h-4 w-4" />
          </div>
          <div className="flex flex-col gap-0.5 leading-none">
            <span className="text-xs font-semibold text-foreground">
              Install SI Manager
            </span>
            <span className="text-xs text-muted-foreground">
              Add to home screen / desktop
            </span>
          </div>
        </button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleClick()}
          className={cn("h-9 gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0", className)}
        >
          <Download className="h-3.5 w-3.5" />
          <span>Install App</span>
        </Button>
      )}

      <Dialog open={showIOSGuide} onOpenChange={setShowIOSGuide}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Install SI Manager on iOS</DialogTitle>
            <DialogDescription>
              Add SI Manager to your home screen for quick launch and full-screen access.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3 py-2 text-sm text-foreground">
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                1
              </span>
              <span className="leading-relaxed">
                Tap the <Share className="inline h-4 w-4 mx-0.5 align-text-bottom text-primary" />{" "}
                <strong>Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                2
              </span>
              <span className="leading-relaxed">
                Scroll down and choose{" "}
                <PlusSquare className="inline h-4 w-4 mx-0.5 align-text-bottom text-primary" />{" "}
                <strong>Add to Home Screen</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                3
              </span>
              <span className="leading-relaxed">
                Tap <strong>Add</strong> in the top-right corner to finish installing.
              </span>
            </li>
          </ol>
        </DialogContent>
      </Dialog>
    </>
  );
}
