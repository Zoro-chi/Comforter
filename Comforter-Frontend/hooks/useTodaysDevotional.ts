import { useState, useEffect } from "react";
import {
  publicDevotionalService,
  TodaysDevotional,
} from "@/services/publicDevotionalService";

interface UseTodaysDevotionalReturn {
  devotional: TodaysDevotional | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export const useTodaysDevotional = (): UseTodaysDevotionalReturn => {
  const [devotional, setDevotional] = useState<TodaysDevotional | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTodaysDevotional = async () => {
    try {
      setLoading(true);
      setError(null);

      const data = await publicDevotionalService.getTodaysDevotional();

      if (data) {
        setDevotional(data);
      } else {
        setError("No devotional available for today");
      }
    } catch (err) {
      console.error("Error fetching today's devotional:", err);
      setError("Unable to load today's devotional");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTodaysDevotional();
  }, []);

  return {
    devotional,
    loading,
    error,
    refetch: fetchTodaysDevotional,
  };
};

export default useTodaysDevotional;
