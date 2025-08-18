import { useToast as useToastContext } from "@/contexts/ToastContext";
import { ToastType } from "@/types/toast";

export const useToast = () => {
  const { showToast, hideToast, hideAllToasts } = useToastContext();

  const toast = {
    success: (message: string, title?: string, duration?: number) => {
      showToast({
        type: "success" as ToastType,
        message,
        title,
        duration,
      });
    },

    error: (message: string, title?: string, duration?: number) => {
      showToast({
        type: "error" as ToastType,
        message,
        title,
        duration,
      });
    },

    warning: (message: string, title?: string, duration?: number) => {
      showToast({
        type: "warning" as ToastType,
        message,
        title,
        duration,
      });
    },

    info: (message: string, title?: string, duration?: number) => {
      showToast({
        type: "info" as ToastType,
        message,
        title,
        duration,
      });
    },

    custom: (config: {
      type: ToastType;
      message: string;
      title?: string;
      duration?: number;
      action?: {
        label: string;
        onPress: () => void;
      };
    }) => {
      showToast(config);
    },

    hide: hideToast,
    hideAll: hideAllToasts,
  };

  return toast;
};
