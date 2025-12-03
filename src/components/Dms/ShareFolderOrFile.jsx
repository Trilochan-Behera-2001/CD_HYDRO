import React, { useState, useEffect } from "react";
import {
  Box,
  Button,
  Typography,
  IconButton,
  Tooltip,
  Modal,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";

import { toast } from "react-toastify";
import FolderIcon from "@mui/icons-material/Folder";
import InsertDriveFileIcon from "@mui/icons-material/InsertDriveFile";
import DownloadIcon from "@mui/icons-material/Download";
import ShareIcon from "@mui/icons-material/Share";
import RecyclingIcon from "@mui/icons-material/Recycling";
import { PageLoader } from "../pageload/PageLoader";
import ReusableDataTable from "../Common/ReusableDataTable";
import ReusableDialog from "../Common/ReusableDialog";
import api from "../../Api/Api";
import useAuthStore from "../../store/Store";
import { encryptPayload } from "../../utils/encrypt";

const TABS = {
  SHARE: "SHARE",
  PUBLIC: "PUBLIC",
  TRASH: "TRASH",
};

const ShareFolderOrFile = () => {
  const [activeTab, setActiveTab] = useState(TABS.SHARE);
  const [files, setFiles] = useState([]);
  const [headerName, setHeaderName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const token = useAuthStore.getState().token;
  const [navHistory, setNavHistory] = useState([]);

  // Recover modal
  const [openRecoverConfirm, setOpenRecoverConfirm] = useState(false);
  const [selectedFileForRecover, setSelectedFileForRecover] = useState(null);

  // Share modal
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [selectedFileForShare, setSelectedFileForShare] = useState(null);

  // Share modal data
  const [shareEntities, setShareEntities] = useState([]);
  const [selectedEntityCode, setSelectedEntityCode] = useState("");
  const [shareProfiles, setShareProfiles] = useState([]);
  const [shareActions, setShareActions] = useState([]);
  const [shareError, setShareError] = useState("");
  const [allChecked, setAllChecked] = useState(false);
  const [confirmShareModal, setConfirmShareModal] = useState(false);

  const fetchSharedList = async (folderOrFileLink = null) => {
    try {
      setIsLoading(true);
      const response = await api.get(
        `/dms/share/list?folderOrFileLink=${folderOrFileLink ?? ""}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const result = response.data;
      if (result?.outcome) {
        setFiles(result.data.folderAndFiles);
        setHeaderName(result.data.nameOfHeader);
      }
    } catch (error) {
      console.error("Error fetching share list:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPublicList = async (folderOrFileLink = null) => {
    try {
      setIsLoading(true);
      const response = await api.get(
        `/dms/public/list?folderOrFileLink=${folderOrFileLink ?? ""}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const result = response.data;
      if (result?.outcome) {
        setFiles(result.data.folderAndFiles);
        setHeaderName(result.data.nameOfHeader);
      }
    } catch (error) {
      console.error("Error fetching public list:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchTrashList = async () => {
    try {
      setIsLoading(true);
      const response = await api.get(`/dms/trash/list`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = response.data;
      if (result?.outcome) {
        setFiles(result.data.folderAndFiles);
        setHeaderName(result.data.nameOfHeader);
      }
    } catch (error) {
      console.error("Error fetching trash list:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setNavHistory([]);
    if (activeTab === TABS.SHARE) fetchSharedList(null);
    else if (activeTab === TABS.PUBLIC) fetchPublicList(null);
    else if (activeTab === TABS.TRASH) fetchTrashList();
  }, [activeTab]);

  const handleOpenFolderOrFile = async(file) => {
    if (file.folderOrFile === "FOLDER" && activeTab !== TABS.TRASH) {
      setNavHistory((prev) => [...prev, file.folderFileName]);

      if (activeTab === TABS.SHARE) fetchSharedList(file.folderOrFileLink);
      else if (activeTab === TABS.PUBLIC)
        fetchPublicList(file.folderOrFileLink);
      } else if(file.folderOrFile === "FOLDER" && activeTab === TABS.TRASH)  return;
      else  {
     try {
      setIsLoading(true);
      const raw = file;
      const dto = {
        documentPath: raw.parent?.folderFileName || raw.document_path || raw.filePath || raw.path || undefined,
        documentName: raw.documentName || raw.document_name || raw.folderFileName || raw.fileName || item.name || "document",
      };
      Object.keys(dto).forEach((k) => dto[k] === undefined && delete dto[k]);

      const payload = encryptPayload(dto);
      const body = JSON.stringify({ dataObject: payload });

      const resp = await api.post("download/view-doc", body, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "text/plain" },
      });

      if (!resp || !resp.data) {
        toast.error("Invalid response from server");
        return;
      }

      if (!resp.data.outcome) {
        toast.error(resp?.data?.message || "Unable to view document");
        return;
      }

      const base64Src = resp.data.data;
      if (!base64Src || typeof base64Src !== "string") {
        if (typeof resp.data.data === "string" && resp.data.data.startsWith("/")) {
          window.open(resp.data.data, "_blank");
          return;
        }

          toast.error("Server did not return document data");
        return;
      }

      const match = base64Src.match(/^data:(.+);base64,(.*)$/s);
      if (!match) {
        if (base64Src.startsWith("http") || base64Src.startsWith("/")) {
          window.open(base64Src, "_blank");
          return;
        }
          toast.error("Received unexpected document format");
        return;
      }

      const mime = match[1];
      const b64 = match[2];

      const byteCharacters = atob(b64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);

      const blob = new Blob([byteArray], { type: mime });

      const url = window.URL.createObjectURL(blob);

      const win = window.open(url, "_blank");
      if (!win) {
        window.location.href = url;
      }

      setTimeout(() => {
        try {
          window.URL.revokeObjectURL(url);
        } catch (e) {}
      }, 1000 * 10);
    } catch (err) {
      console.error("Open file failed", err);
        toast.error("Could not open document");
    } finally {
      setIsLoading(false);
    }
    }
  };

  const handleDownload = async (file) => {
    try {
      const resp = await api.get(
        `/dms/downloadFile-With-Link?fileLink=${file.folderOrFileLink}`,
        { responseType: "blob" }
      );
      const contentType = (resp.headers["content-type"] || "").toLowerCase();
      const contentDisposition = resp.headers["content-disposition"] || "";

      if (contentType.includes("json")) {
        const text = await resp.data.text();
        try {
          const err = JSON.parse(text);
          toast.error(err?.message || "Download error");
        } catch {
          toast.error("Download error");
        }
        return;
      }

      let filename = "";
      const match = contentDisposition.match(
        /filename\*?=UTF-8''([^;]+)|filename="?([^";]+)"?/i
      );
      if (match) {
        filename = decodeURIComponent((match[1] || match[2] || "").trim());
      }

      if (!filename) {
        let baseName = file.folderFileName || "download";
        if (file.folderOrFile === "FOLDER") baseName += ".zip";
        filename = baseName;
      }

      const blob = new Blob([resp.data], {
        type: contentType || "application/octet-stream",
      });
      const url = window.URL.createObjectURL(blob);

      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();

      setTimeout(() => URL.revokeObjectURL(url), 1000 * 60);
    } catch (err) {
      console.error("Download error:", err);
      toast.error("Failed to download file");
    }
  };

  const confirmRecover = (file) => {
    setSelectedFileForRecover(file);
    setOpenRecoverConfirm(true);
  };

  const handelShare = () => {
    setConfirmShareModal(true);
  };

  const handleRecover = () => {
    console.log("Recover:", selectedFileForRecover.folderOrFileLink);
    setOpenRecoverConfirm(false);
  };

  const fetchShareEntities = async (folderOrFileLink) => {
    if (!folderOrFileLink) return;
    setIsLoading(true);
    setShareError("");
    try {
      const resp = await api.get(
        `/DMSAjax/getShareActions?folderOrFileLink=${folderOrFileLink}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const result = resp.data;
      if (result?.outcome) {
        const data = result.data || result;
        setShareEntities(data.shareEntities || []);
      } else {
        toast.error(result?.message || "Failed to load share entities");
      }
    } catch (e) {
      console.error("Error fetching share entities:", e);
      toast.error("Error fetching share entities");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProfilesByShareEntity = async (
    shareEntityCode,
    folderOrFileLink
  ) => {
    if (!shareEntityCode || !folderOrFileLink) return;
    setIsLoading(true);
    setShareError("");
    setShareProfiles([]);
    setShareActions([]);
    setAllChecked(false);

    try {
      setIsLoading(true);
      const resp = await api.get(`/DMSAjax/getDataByShareEntityCode`, {
        headers: { Authorization: `Bearer ${token}` },
        params: {
          shareEntityCode,
          folderOrFileLink,
          scope: false,
        },
      });

      const result = resp.data;
      if (result?.outcome) {
        const data = result.data || result;
        const allActions = data.allActions || [];
        const profiles = (data.profiles || []).map((p) => ({
          ...p,
          selectedActions: p.actions || [],
          checked: !!p.isAllReadyShared,
        }));

        setShareActions(allActions);
        setShareProfiles(profiles);
        setAllChecked(profiles.length > 0 && profiles.every((p) => p.checked));
      } else {
        toast.error(result?.message || "Failed to load profiles");
      }
    } catch (e) {
      console.error("Error fetching profiles:", e);
      toast.error("Error fetching profiles");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenShareModal = async (file) => {
    setSelectedFileForShare(file);
    setShareModalOpen(true);
    setSelectedEntityCode("");
    setShareEntities([]);
    setShareProfiles([]);
    setShareActions([]);
    setShareError("");
    setAllChecked(false);

    // like JSP shareFolder(): first get share entities
    await fetchShareEntities(file.folderOrFileLink);
  };

  const handleCloseShareModal = () => {
    setShareModalOpen(false);
    setSelectedFileForShare(null);
    setShareEntities([]);
    setShareProfiles([]);
    setShareActions([]);
    setSelectedEntityCode("");
    setShareError("");
    setAllChecked(false);
  };

  const handleChangeShareEntity = (e) => {
    const code = e.target.value;
    setSelectedEntityCode(code);
    if (selectedFileForShare) {
      fetchProfilesByShareEntity(code, selectedFileForShare.folderOrFileLink);
    }
  };

  const handleProfileActionsChange = (profileId, newActions) => {
    setShareProfiles((prev) =>
      prev.map((p) =>
        p.profileId === profileId ? { ...p, selectedActions: newActions } : p
      )
    );
  };

  const handleProfileCheckedChange = (profileId, checked) => {
    setShareProfiles((prev) =>
      prev.map((p) => (p.profileId === profileId ? { ...p, checked } : p))
    );
    setAllChecked((prevAll) => {
      const updated = shareProfiles.map((p) =>
        p.profileId === profileId ? { ...p, checked } : p
      );
      return updated.length > 0 && updated.every((p) => p.checked);
    });
  };

  const handleCheckAll = (event) => {
    const checked = event.target.checked;
    setAllChecked(checked);
    setShareProfiles((prev) => prev.map((p) => ({ ...p, checked })));
  };

  const handleBreadcrumbClick = (index) => {
    const targetLink = index === -1 ? "" : navHistory[index];

    setNavHistory((prev) => prev.slice(0, index + 1));

    if (activeTab === TABS.SHARE) fetchSharedList(targetLink);
    else if (activeTab === TABS.PUBLIC) fetchPublicList(targetLink);
  };

  const getRootName = () => {
  if (activeTab === TABS.SHARE) return "Shared With Me";
  if (activeTab === TABS.PUBLIC) return "Public Folders";
  return ""; 
};

  const handleSubmitShare = async () => {
    setConfirmShareModal(false);
    if (!selectedFileForShare) {
      toast.warning("No file or folder selected.");
      return;
    }
    if (!selectedEntityCode) {
       toast.warning("Please select a Share Entity.");
      return;
    }

    const selectedProfiles = shareProfiles.filter((p) => p.checked);
    if (selectedProfiles.length === 0) {
      toast.warning("Please select at least one profile.");
      return;
    }

    for (const p of selectedProfiles) {
      if (!p.selectedActions || p.selectedActions.length === 0) {
         toast.warning(
          `Please select at least one action for "${
            p.profileName || p.profileCode
          }".`
        );
        return;
      }
    }

    const shareData = {
      fileFolderLink: selectedFileForShare.folderOrFileLink,
      profiles: selectedProfiles.map((p) => ({
        profileId: p.profileId,
        actions: p.selectedActions,
        profileCode: p.profileCode,
      })),
      shareEntityCode: selectedEntityCode,
    };

    try {
      setIsLoading(true);
      const shareDataStr = JSON.stringify(shareData);
      const shareDataBase64 = window.btoa(shareDataStr);

      const formData = new URLSearchParams();
      formData.append("shareEntityData", shareDataBase64);
      formData.append(
        "folderOrFileLink",
        selectedFileForShare.folderOrFileLink
      );
      formData.append("redirectUrl", "shareList");

      const resp = await api.post(`/dms/shareEntitiesModalData`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      console.log("SHARE SUBMIT RESPONSE:", resp.data);
      toast.success(resp.data?.data?.messageVal || "Shared successfully!");
      handleCloseShareModal();
      if (activeTab === TABS.SHARE) {
        fetchSharedList(null);
      }
    } catch (e) {
      console.error("Error submitting share:", e);
      toast.error("Failed to share file/folder.");
    } finally {
      setIsLoading(false);
    }
  };

  const columns = [
    {
      name: "Sl No",
      selector: (row, idx) => idx + 1,
      width: "80px",
      center: true,
    },
    {
      name: "File/Folder Name",
      selector: (row) => row.folderFileName,
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span
            onDoubleClick={() => handleOpenFolderOrFile(row)}
            className="cursor-pointer flex items-center"
          >
            {row.folderOrFile === "FILE" ? (
              <InsertDriveFileIcon sx={{ color: "#01579b" }} />
            ) : (
              <FolderIcon sx={{ color: "#01579b" }} />
            )}
          </span>
          <span
            onDoubleClick={() => handleOpenFolderOrFile(row)}
            className="cursor-pointer"
            title={row.folderFileName}
            style={{
              maxWidth: 180,
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
            }}
          >
            {row.folderFileName}
          </span>
        </div>
      ),
      grow: 2,
    },
    { name: "Size", selector: (row) => row.sizeStr, width: "120px" },
    {
      name: "Modified Date",
      selector: (row) => row.updatedTimeWithAmPm,
      width: "170px",
    },
    {
      name: "Owner",
      cell: (row) => row.owner || "-",
      width: "140px",
      center: true,
    },
    {
      name: "Actions",
      cell: (row) => (
        <div className="flex flex-wrap">
          {activeTab !== TABS.TRASH && (
            <Tooltip title="Download">
              <IconButton
                size="small"
                sx={{
                  mx: 0.6,
                  borderRadius: "10px",
                  backgroundColor: "#fff",
                  border: "1.7px solid #2ecc71",
                  color: "#2ecc71",
                  transition: "0.3s",
                  padding: "6px",
                  "&:hover": { backgroundColor: "#2ecc71", color: "#fff" },
                }}
                onClick={() => handleDownload(row)}
              >
                <DownloadIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}

          {activeTab !== TABS.TRASH && (
            <Tooltip title="Share">
              <IconButton
                size="small"
                sx={{
                  mx: 0.6,
                  borderRadius: "10px",
                  backgroundColor: "#fff",
                  border: "1.7px solid #2980b9",
                  color: "#2980b9",
                  transition: "0.3s",
                  padding: "6px",
                  "&:hover": { backgroundColor: "#2980b9", color: "#fff" },
                }}
                onClick={() => handleOpenShareModal(row)}
              >
                <ShareIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}

          {activeTab === TABS.TRASH && (
            <Tooltip title="Recover">
              <IconButton
                size="small"
                sx={{
                  mx: 0.6,
                  borderRadius: "10px",
                  backgroundColor: "#fff",
                  border: "1.7px solid #27ae60",
                  color: "#27ae60",
                  transition: "0.3s",
                  padding: "6px",
                  "&:hover": { backgroundColor: "#27ae60", color: "#ffffffff" },
                }}
                onClick={() => confirmRecover(row)}
              >
                <RecyclingIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ),
      width: "160px",
    },
  ];

  return (
    <>
      {isLoading && <PageLoader />}
  <Box
  className="bg-slate-50 text-slate-900"
  sx={{ minHeight: "100vh", m: 0, p: 0 }}
>
  <Box
    sx={{
      backgroundColor: "#f8f3f3ff",
      borderRadius: "12px",
      border: "2px solid #e5e7eb",
      boxShadow: "0px 4px 12px rgba(0, 0, 0, 0.06)",
      width: "100%",
      height: "500px",
      mx: "auto",
      mb:3,
      p: 2,
    }}
  >
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 4,
        mt:4,
        mb: 5,
      }}
    >
      <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", minWidth: "350px" }}>
        <Button
          variant={activeTab === TABS.SHARE ? "contained" : "outlined"}
          onClick={() => setActiveTab(TABS.SHARE)}
          sx={{
            backgroundColor:
              activeTab === TABS.SHARE ? "#0d6efd" : "transparent",
            color: activeTab === TABS.SHARE ? "#fff" : "#0d6efd",
            borderColor: "#0d6efd",
            fontWeight: 600,
            px: 3,
            py: 1,
            boxShadow:
              activeTab === TABS.SHARE
                ? "2px 4px 8px rgba(13,110,253,0.5)"
                : "none",
            "&:hover": { backgroundColor: "#0b5ed7", color: "#fff" },
            borderRadius: "10px",
            transition: "0.3s",
          }}
        >
          Shared With Me
        </Button>

        <Button
          variant={activeTab === TABS.PUBLIC ? "contained" : "outlined"}
          onClick={() => setActiveTab(TABS.PUBLIC)}
          sx={{
            backgroundColor:
              activeTab === TABS.PUBLIC ? "#20c997" : "transparent",
            color: activeTab === TABS.PUBLIC ? "#fff" : "#20c997",
            borderColor: "#20c997",
            fontWeight: 600,
            px: 3,
            py: 1,
            boxShadow:
              activeTab === TABS.PUBLIC
                ? "2px 4px 8px rgba(32,201,151,0.5)"
                : "none",
            "&:hover": { backgroundColor: "#198754", color: "#fff" },
            borderRadius: "10px",
            transition: "0.3s",
          }}
        >
          Public Folders
        </Button>

        <Button
          variant={activeTab === TABS.TRASH ? "contained" : "outlined"}
          onClick={() => setActiveTab(TABS.TRASH)}
          sx={{
            backgroundColor:
              activeTab === TABS.TRASH ? "#dc3545" : "transparent",
            color: activeTab === TABS.TRASH ? "#fff" : "#dc3545",
            borderColor: "#dc3545",
            fontWeight: 600,
            px: 3,
            py: 1,
            boxShadow:
              activeTab === TABS.TRASH
                ? "2px 4px 8px rgba(220,53,69,0.5)"
                : "none",
            "&:hover": { backgroundColor: "#bb2d3b", color: "#fff" },
            borderRadius: "10px",
            transition: "0.3s",
          }}
        >
          Trash Folders
        </Button>
      </Box>

      {activeTab !== TABS.TRASH && (
        <Box
          sx={{
            fontSize: "14px",
            fontWeight: 600,
            textAlign: "right",
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            maxWidth: "60%",
            mr:10,
          }}
        >
          <span
            style={{ cursor: "pointer", color: "#0d6efd" }}
            onClick={() => handleBreadcrumbClick(-1)}
          >
            {getRootName()}
          </span>

          {navHistory.map((item, idx) => (
            
            <span key={idx}>
              {" > "}
              <span
                style={{ cursor: "pointer", color: "#0d6efd" }}
                onClick={() => handleBreadcrumbClick(idx)}
              >
              
                {decodeURIComponent(item.split("/").pop()) || "Folder"}
              </span>
            </span>
          ))}
        </Box>
      )}
    </Box>

    <ReusableDataTable data={files} columns={columns} />

    
        <ReusableDialog
          open={openRecoverConfirm}
          onClose={() => setOpenRecoverConfirm(false)}
          onConfirm={handleRecover}
          title="Confirm Recovery"
          description={
            selectedFileForRecover
              ? `Do you want to recover ${selectedFileForRecover.folderFileName}?`
              : ""
          }
        />

        <ReusableDialog
          open={confirmShareModal}
          onClose={() => setConfirmShareModal(false)}
          onConfirm={handleSubmitShare}
          title="Confirm Share"
          description={
            selectedFileForShare
              ? `Do you want to share the ${selectedFileForShare.folderFileName}?`
              : ""
          }
        />

     <Modal open={shareModalOpen} onClose={handleCloseShareModal}>
          <Box
            sx={{
              position: "fixed",
              top: "50%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              width: 750,
              maxHeight: "90vh",
              bgcolor: "background.paper",
              boxShadow: 24,
              borderRadius: 2.5,
              outline: "none",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <Box
              sx={{
                padding: "10px 16px",
                backgroundColor: "#0057b8",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderTopLeftRadius: 10,
                borderTopRightRadius: 10,
              }}
            >
              <Typography
                sx={{ color: "#fff", fontSize: "15px", fontWeight: 600 }}
              >
                Share File/Folder
              </Typography>

              <IconButton size="small" onClick={handleCloseShareModal}>
                <Typography sx={{ color: "white", fontWeight: "bold" }}>
                  ✕
                </Typography>
              </IconButton>
            </Box>

            <Box
              sx={{
                padding: "10px 16px",
                fontSize: "14px",
                display: "flex",
                alignItems: "center",
                gap: 1,
                flexShrink: 0,
              }}
            >
              📁 <b>{selectedFileForShare?.folderFileName}</b>
            </Box>

            <Box sx={{ padding: "0 16px 12px", flexShrink: 0 }}>
              <FormControl size="small" sx={{ width: 250 }}>
                <InputLabel>Share Entity</InputLabel>
                <Select
                  value={selectedEntityCode}
                  label="Share Entity"
                  onChange={handleChangeShareEntity}
                >
                  <MenuItem value="">
                    <em>-- Select Share Entity --</em>
                  </MenuItem>
                  {shareEntities.map((se) => (
                    <MenuItem
                      key={se.shareEntityCode}
                      value={se.shareEntityCode}
                    >
                      {se.shareEntityName}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {shareError && (
                <Typography sx={{ color: "red", fontSize: 12, mt: 1 }}>
                  {shareError}
                </Typography>
              )}
            </Box>

            <Box
              sx={{
                padding: "0 16px 16px",
                overflowY: "auto",
                flexGrow: 1,
                scrollbarWidth: "thin",
                "&::-webkit-scrollbar": { width: "6px" },
                "&::-webkit-scrollbar-thumb": {
                  backgroundColor: "#999",
                  borderRadius: "4px",
                },
              }}
            >
              <Table
                size="small"
                sx={{
                  border: "1px solid #ddd",
                  borderRadius: "6px",
                  overflow: "hidden",
                }}
              >
                <TableHead>
                  <TableRow sx={{ backgroundColor: "#6b280a" }}>
                    {["Sl", "Share-To", "Type", "Access Facilities"].map(
                      (h) => (
                        <TableCell
                          key={h}
                          sx={{ color: "white", fontWeight: 600 }}
                        >
                          {h}
                        </TableCell>
                      )
                    )}
                    <TableCell sx={{ color: "white", fontWeight: 600 }}>
                      <Checkbox
                        checked={allChecked}
                        onChange={handleCheckAll}
                        sx={{ color: "white" }}
                      />
                      Check-All
                    </TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {shareProfiles.length > 0 ? (
                    shareProfiles.map((p, i) => (
                      <TableRow key={p.profileId}>
                        <TableCell>{i + 1}</TableCell>
                        <TableCell>{p.profileName}</TableCell>
                        <TableCell>{p.profileCode}</TableCell>
                        <TableCell>
                          <FormControl fullWidth size="small">
                            <Select
                              multiple
                              value={p.selectedActions ?? []}
                              onChange={(e) =>
                                handleProfileActionsChange(
                                  p.profileId,
                                  e.target.value
                                )
                              }
                              renderValue={(selected) =>
                                shareActions
                                  .filter((a) => selected.includes(a.actionId))
                                  .map((a) => a.actionName)
                                  .join(", ")
                              }
                            >
                              {shareActions.map((a) => (
                                <MenuItem value={a.actionId} key={a.actionId}>
                                  <Checkbox
                                    checked={p.selectedActions.includes(
                                      a.actionId
                                    )}
                                  />
                                  {a.actionName}
                                </MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                        </TableCell>
                        <TableCell>
                          <Checkbox
                            checked={p.checked}
                            onChange={(e) =>
                              handleProfileCheckedChange(
                                p.profileId,
                                e.target.checked
                              )
                            }
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} align="center">
                        Select a Share Entity ↑
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Box>

            <Box
              sx={{
                padding: "10px 16px",
                borderTop: "1px solid #ddd",
                display: "flex",
                justifyContent: "flex-end",
                gap: 1,
                flexShrink: 0,
              }}
            >
              <Button
                variant="contained"
                color="error"
                onClick={handleCloseShareModal}
              >
                Close
              </Button>
              <Button variant="contained" color="primary" onClick={handelShare}>
                Share
              </Button>
            </Box>
          </Box>
        </Modal>
  </Box>
</Box>

    </>
  );
};

export default ShareFolderOrFile;
