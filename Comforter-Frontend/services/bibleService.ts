import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth } from "@/config/firebase";

const BACKEND_URL =
  process.env.EXPO_PUBLIC_BACKEND_URL || "http://localhost:3000";

async function getAuthHeaders(): Promise<{ [k: string]: string }> {
  const user = await AsyncStorage.getItem("user");
  const userData = user ? JSON.parse(user) : null;
  let idToken = userData?.idToken;
  if (!idToken) {
    const currentUser = auth.currentUser;
    if (currentUser) {
      idToken = await currentUser.getIdToken();
    }
  }
  return {
    Authorization: idToken ? `Bearer ${idToken}` : "",
    "Content-Type": "application/json",
  };
}

export const bibleService = {
  async fetchBooks(translation = "KJV") {
    const headers = await getAuthHeaders();
    const res = await fetch(`${BACKEND_URL}/api/bible/${translation}/books`, {
      method: "GET",
      headers,
    });
    if (!res.ok) throw new Error("Failed to fetch books");
    return res.json();
  },

  async fetchChaptersByBook(translation = "KJV", bookName: string) {
    const headers = await getAuthHeaders();
    const url = `${BACKEND_URL}/api/bible/${translation}/books/${encodeURIComponent(
      bookName
    )}/chapters`;

    // Dev logging
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log("[bibleService] fetchChaptersByBook URL:", url);
    }

    const res = await fetch(url, {
      method: "GET",
      headers,
    });

    if (!res.ok) throw new Error("Failed to fetch chapters");
    const data = await res.json();

    // Dev logging
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      console.log("[bibleService] fetchChaptersByBook response:", data);
    }

    return data;
  },

  async fetchVersesByBookChapter(
    translation = "KJV",
    bookName: string,
    chapterNumber: number
  ) {
    const headers = await getAuthHeaders();
    const url = `${BACKEND_URL}/api/bible/${translation}/books/${encodeURIComponent(
      bookName
    )}/chapters/${chapterNumber}/verses`;
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      // dev-only logging to confirm network calls
      // eslint-disable-next-line no-console
      console.debug("[bibleService] fetchVerses url:", url);
      // eslint-disable-next-line no-console
      console.debug(
        "[bibleService] headers:",
        Object.keys(headers).filter((k) => headers[k])
      );
    }

    const res = await fetch(url, {
      method: "GET",
      headers,
    });

    if (typeof __DEV__ !== "undefined" && __DEV__) {
      // eslint-disable-next-line no-console
      console.debug("[bibleService] fetchVerses status:", res.status);
    }

    if (!res.ok) {
      // try to surface server message in dev logs
      if (typeof __DEV__ !== "undefined" && __DEV__) {
        try {
          const text = await res.text();
          // eslint-disable-next-line no-console
          console.debug("[bibleService] fetchVerses error body:", text);
        } catch (e) {
          // ignore
        }
      }
      throw new Error("Failed to fetch verses");
    }

    const data = await res.json();
    if (typeof __DEV__ !== "undefined" && __DEV__) {
      try {
        // Log a compact snapshot of returned data
        const sample = Array.isArray(data)
          ? data.slice(0, 5)
          : data?.verses?.slice(0, 5) || data;
        // eslint-disable-next-line no-console
        console.debug("[bibleService] fetchVerses data sample:", sample);
      } catch (e) {
        // ignore
      }
    }

    return data;
  },
};
