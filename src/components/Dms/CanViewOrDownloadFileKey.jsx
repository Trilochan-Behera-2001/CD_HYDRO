import React, { useEffect, useState } from "react";
import { Box, TextField, Button, Typography, Snackbar, Alert } from "@mui/material";
import api, { BASE_URL } from "../../Api/Api";
import { useSearchParams } from "react-router-dom";
import useAuthStore from "../../store/Store";
import { toast } from "react-toastify";


const CanViewOrDownloadFileKey = () => {
  const [searchParams] = useSearchParams();
  const folderOrFileLink = searchParams.get("folderOrFileLink") || "";
  // const token = useAuthStore.getState().token;

  const [keyValue, setKeyValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, severity: "info", message: "" })

  // Attempt to hide app header/sidebar if the host layout uses known selectors.
  useEffect(() => {
    const selectorsToHide = [
      ".app-header",
      ".header",
      "#header",
      ".site-header",
      ".sidebar",
      "#sidebar",
      ".app-sidebar",
      ".left-column",
    ];

    const hiddenNodes = [];
    selectorsToHide.forEach((sel) => {
      document.querySelectorAll(sel).forEach((el) => {
        // store original style for restore
        hiddenNodes.push({ el, old: el.style.display });
        el.style.display = "none";
      });
    });

    // also hide overflow on body to center nicely
    const oldBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      // restore
      hiddenNodes.forEach(({ el, old }) => {
        el.style.display = old || "";
      });
      document.body.style.overflow = oldBodyOverflow || "";
    };
  }, []);

  const handleCloseSnackbar = () => setSnackbar((s) => ({ ...s, open: false }));

  const openUrlInNewTab = (url) => {
    try {
      const w = window.open(url, "_blank");
      if (!w) {
        // popup blocked: navigate current tab
        window.location.href = url;
      }
    } catch (err) {
      console.error("openUrlInNewTab error", err);
      window.location.href = url;
    }
  };

  const handleSend = async () => {
    if (!keyValue.trim()) {
      toast.warning("Please enter the KEY", "warning");
      return;
    }
    if (!folderOrFileLink) {
      toast.warning("Missing file identifier", "error");
      return;
    }


    const isFolder = folderOrFileLink.includes("/folder/") || 
                    folderOrFileLink.endsWith("/"); 

    setLoading(true);
    try {
      const url = `${BASE_URL}dms/downloadFile-With-Key`;
      const resp = await api.get(url, {
        params: { fileLink: folderOrFileLink, apiKey: keyValue.trim() },
        responseType: "blob",
      });

      const contentType = (resp.headers["content-type"] || resp.headers["Content-Type"] || "").toLowerCase();
      const contentDisposition = resp.headers["content-disposition"] || resp.headers["Content-Disposition"] || "";

      if (contentType.includes("json")) {
        const text = await resp.data.text();
        let errMsg = "Server error";
        try {
          const json = JSON.parse(text);
          errMsg = json?.message || json?.error || JSON.stringify(json);
        } catch {}
        toast.error(`Server: ${errMsg}`, "error");
        return;
      }

      let filename = "";
      const cdMatch = contentDisposition.match(/filename\*?=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
      if (cdMatch) {
        filename = decodeURIComponent((cdMatch[1] || cdMatch[2] || "").trim());
      }

      if (!filename) {
        const baseName = (folderOrFileLink || "").split("/").pop() || "file";
        filename = isFolder ? `${baseName}.zip` : baseName;
      }

      const blob = new Blob([resp.data], { type: contentType || "application/octet-stream" });
      const objectUrl = URL.createObjectURL(blob);

      // FORCE DOWNLOAD FOR FOLDERS
      if (isFolder || filename.toLowerCase().endsWith(".zip") || contentType.includes("zip")) {
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = filename || "folder.zip";
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.success("Folder download started", "success");
      } 
      // PREVIEW FOR FILES (images, PDF, text)
      else if (
        contentType.startsWith("image/") ||
        contentType === "application/pdf" ||
        contentType.startsWith("text/") ||
        contentType.includes("html")
      ) {
        const win = window.open(objectUrl, "_blank");
        if (win) {
          toast.success("Opening file in new tab...", "success");
        } else {
          // Popup blocked → fallback to download
          const a = document.createElement("a");
          a.href = objectUrl;
          a.download = filename || "file";
          document.body.appendChild(a);
          a.click();
          a.remove();
          toast.success("Download started (popup blocked)", "success");
        }
      } 
      // OTHER FILES → DOWNLOAD
      else {
        const a = document.createElement("a");
        a.href = objectUrl;
        a.download = filename || "download";
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast.success("Download started", "success");
      }

      // Clean up
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000 * 60);
    } catch (err) {
      console.error("Download with key failed", err);
      let msg = "Failed to download file";
      if (err?.response?.status === 403) msg = "Invalid or expired key";
      if (err?.response?.status === 404) msg = "File not found";
      toast.error(msg, "error");
    } finally {
      setLoading(false);
    }
  };


  // allow pressing Enter to submit
  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSend();
  };

  return (
    <Box
      sx={{
        width: "100vw",
        height: "100vh",
        bgcolor: "#5f7f88", // similar blue bg from your screenshot
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        pt: 8,
      }}
    >
      <Box
        sx={{
          width: ["90%", 680],
          maxWidth: "calc(100% - 48px)",
          display: "flex",
          alignItems: "center",
          background: "#fff",
          borderRadius: "28px",
          boxShadow: "0 8px 18px rgba(0,0,0,0.25)",
          overflow: "hidden",
        }}
      >
        <Box sx={{ flex: 1, px: 4, py: 2 }}>

          <TextField
            placeholder=" Please enter your key to access the file"
            value={keyValue}
            onChange={(e) => setKeyValue(e.target.value)}
            onKeyDown={handleKeyDown}
            fullWidth
            size="small"
            sx={{
              mt: 1,
              "& .MuiInputBase-root": {
                borderRadius: "8px",
                bgcolor: "#fafafa",
              },
            }}
          />
        </Box>

        <Box sx={{ pr: 2, pl: 1 }}>
          <Button
            variant="contained"
            onClick={handleSend}
            disabled={loading}
            sx={{
              bgcolor: "#f14e5d",
              borderRadius: "20px",
              px: 5,
              py: 1.5,
              textTransform: "uppercase",
              fontWeight: 600,
              boxShadow: "0 6px 14px rgba(0,0,0,0.2)",
              "&:hover": { bgcolor: "#e84350" },
            }}
          >
            {loading ? "Opening..." : "SEND"}
          </Button>
        </Box>
      </Box>

      <Snackbar open={snackbar.open} autoHideDuration={3500} onClose={handleCloseSnackbar}>
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: "100%" }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default CanViewOrDownloadFileKey;
