export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastConfig {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  duration?: number;
  action?: {
    label: string;
    onPress: () => void;
  };
}

export interface ToastContextType {
  showToast: (config: Omit<ToastConfig, "id">) => void;
  hideToast: (id: string) => void;
  hideAllToasts: () => void;
}
