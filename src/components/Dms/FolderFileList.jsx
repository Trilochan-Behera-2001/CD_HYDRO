import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Box,
  Typography,
  Grid,
  Card,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Modal,
  Button,
  TextField,
  Divider,
  FormControl,
  Select,
  MenuItem,
  FormControlLabel,
  RadioGroup,
  Radio,
  Snackbar,
  Alert,
  InputAdornment,
  Breadcrumbs,
  Link as MuiLink,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";

import FolderIcon from "@mui/icons-material/Folder";
import DescriptionIcon from "@mui/icons-material/Description";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import AddIcon from "@mui/icons-material/Add";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import CloseIcon from "@mui/icons-material/Close";
import { PageLoader } from "../pageload/PageLoader";
import Menu from "@mui/material/Menu";
import ListItemIcon from "@mui/material/ListItemIcon";
import { toast } from "react-toastify";
import DeleteIcon from "@mui/icons-material/Delete";
import ShareIcon from "@mui/icons-material/Share";
import EditIcon from "@mui/icons-material/Edit";
import GetAppIcon from "@mui/icons-material/GetApp";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import LinkIcon from "@mui/icons-material/Link";

import api from "../../Api/Api";
import { encryptPayload } from "../../utils/encrypt";
import useAuthStore from "../../store/Store";
import "./dms.css";
import ReusableDialog from "../Common/ReusableDialog";

const FolderFileList = () => {
  // UI modals
  const [openFolderModal, setOpenFolderModal] = useState(false);
  const [openUploadModal, setOpenUploadModal] = useState(false);

  // Data loaded from server
  const [items, setItems] = useState([]);
  const [bookmarkedItems, setBookmarkedItems] = useState([]); // from meta or toggle
  const [pageMeta, setPageMeta] = useState({}); // result from /dms/list

  // filters / search / module
  const [folderSearch, setFolderSearch] = useState("");
  const [bookmarkSearch, setBookmarkSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const token = useAuthStore.getState().token;

  // create folder form
  const [folderName, setFolderName] = useState("");
  const [moduleCodeFolder, setModuleCodeFolder] = useState("");
  const [privacyFolder, setPrivacyFolder] = useState("private");
  const [tagsFolder, setTagsFolder] = useState("");
  const [descriptionFolder, setDescriptionFolder] = useState("");

  // upload form
  const [uploadFile, setUploadFile] = useState(null);
  const [moduleCodeUpload, setModuleCodeUpload] = useState("");
  const [privacyUpload, setPrivacyUpload] = useState("private");
  const [tagsUpload, setTagsUpload] = useState("");
  const [descriptionUpload, setDescriptionUpload] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [snackbar, setSnackbar] = useState({ open: false, severity: "success", message: "" });

  // current folder (folderOrFileLink) and type (SELF/SHARED/PUBLIC/TRASH)
  const [currentLink, setCurrentLink] = useState(null);
  const [currentType, setCurrentType] = useState("SELF");
  const [moduleList, setModuleList] = useState([]);

  // breadcrumb / navigation stack
  const [pathStack, setPathStack] = useState([]); // [{id, name}, ...]
  const [currentFolderName, setCurrentFolderName] = useState("Root");

  // rename / delete modals
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [renameTargetItem, setRenameTargetItem] = useState(null);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTargetItem, setDeleteTargetItem] = useState(null);

  // menu (three-dot) state
  const [menuAnchorEl, setMenuAnchorEl] = useState(null);
  const [menuForItem, setMenuForItem] = useState(null);
  const isMenuOpen = Boolean(menuAnchorEl);

  // --- Share modal state ---
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareTargetItem, setShareTargetItem] = useState(null);
  const [shareMode, setShareMode] = useState("API"); // "API" | "LINK" | "INDIVIDUAL"
  const [shareEntities, setShareEntities] = useState([]); // from meta.shareEntities
  const [selectedShareEntity, setSelectedShareEntity] = useState(""); // selected entity id or code
  const [shareEntityData, setShareEntityData] = useState({
    allActions: [], // [{ actionId, actionName, ... }]
    profiles: [], // [{ profileId, profileName, profileCode, actions: [], isAllReadyShared }]
  });
  const [loadingShareEntity, setLoadingShareEntity] = useState(false);
  const [checkAll, setCheckAll] = useState(false);


  // API key & link state
  const [apiKey, setApiKey] = useState(""); // default example
  const [generatedLink, setGeneratedLink] = useState("");

  // normalized actionList and selected access (string)
  const [actionList, setActionList] = useState([]); // normalized: { id, name, code, raw }
  const [accessFacility, setAccessFacility] = useState(""); // holds selected action id/code as string

  // individual share input
  const [individualRecipient, setIndividualRecipient] = useState("");

  // confirmation dialog state
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTitle, setConfirmTitle] = useState("");
  const [confirmDescription, setConfirmDescription] = useState("");

  const pendingSharePayloadRef = useRef(null);
  const searchTimerRef = useRef(null);

  // --- Helper: convert file to base64 string ---
  const fileToBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]); // return only base64 payload
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });

  // --- Fetch folder/files (stable) ---
  const fetchFolderAndFiles = useCallback(
    async ({ folderOrFileLink = null, type = "SELF", moduleCode = "", searchText = "" } = {}) => {
      setIsLoading(true)
      try {
        const params = {
          folderOrFileLink: folderOrFileLink || "",
          type,
          moduleCode: moduleCode || "",
          searchText: searchText || "",
        };

        const resp = await api.get("dms/getFolderAndFiles", { params });
        if (!resp || !resp.data) throw new Error("Invalid response from server");

        if (!resp.data.outcome) {
          toast.error(resp.data.message || "Failed to fetch items", "error");
          setItems([]);
          return;
        }

        const data = resp.data.data || [];
        const mapped = data.map((d) => ({
          id: d.folderOrFileLink,
          name: d.folderFileName || "Untitled",
          type: d.folderOrFile === "FOLDER" ? "folder" : "file",
          icon: d.folderOrFile === "FOLDER" ? <FolderIcon /> : <DescriptionIcon />,
          bookmarked: d.isBookMark || false,
          module: d.moduleCode || "CORE",
          privacy: d.isPublic ? "public" : "private",
          tags: d.tags || "",
          description: d.description || "",
          date: d.updatedTimeWithAmPm || d.createdTimeWithAmPm || "",
          size: d.sizeStr || "0 bytes",
          createdBy: d.createdBy || "Unknown",
          raw: d,
        }));
        setItems(mapped);

        // If server returned current folder name in meta, set it (optional)
        const meta = resp?.data?.meta || resp?.data?.data?.meta || resp?.data?.data?.folderMeta;
        if (meta && meta.currentFolderName) {
          setCurrentFolderName(meta.currentFolderName);
        } else {
          // fallback: if we are at a folder (folderOrFileLink provided), try find it in mapped
          if (folderOrFileLink) {
            const found = mapped.find((m) => m.id === folderOrFileLink);
            if (found) setCurrentFolderName(found.name);
          } else {
            setCurrentFolderName("Root");
          }
        }
      } catch (err) {
        console.error(err);
        toast.error("Error fetching folder/files", "error");
        setItems([]);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // --- Load page meta (/dms/list) and initial list ---
  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      try {
        const params = {
          folderOrFileLink: currentLink || "",
          type: currentType,
        };

        const resp = await api.get("dms/list", { params });
        if (!resp || !resp.data) throw new Error("Invalid response from server");

        if (!resp.data.outcome) {
          toast.error(resp.data.message || "Failed to load metadata", "error");
        } else {
          const meta = resp.data.data || {};
          setPageMeta(meta);
          setModuleList(meta.moduleMstList || []);

          const actionsFromMeta =
            meta.actionList ||
            resp.data?.actionList ||
            resp.data?.data?.actionList ||
            [];

          // Normalize actions to predictable shape: { id, name, code, raw }
          const normalizedActions = (Array.isArray(actionsFromMeta) ? actionsFromMeta : []).map((a) => ({
            raw: a,
            id: a.actionId ?? a.id ?? a.value ?? a.code ?? null,
            name: (a.actionName ?? a.name ?? a.label ?? "").toString(),
            code: a.actionCode ?? a.code ?? "",
          }));

          setActionList(normalizedActions);


          const entitiesFromMeta = meta.shareEntities || resp.data?.shareEntities || resp.data?.data?.shareEntities || [];
          // normalize entity shape: { id, name, raw }
          debugger;
          const normalizedEntities = (Array.isArray(entitiesFromMeta) ? entitiesFromMeta : []).map(e => ({
            raw: e,
            code: e.shareEntityCode,
            name: e.displayName ?? e.entityName ?? e.name ?? (String(e) || ""),
          }));

          setShareEntities(normalizedEntities);

          // optional: default entity selection (choose first if none)
          // if (normalizedEntities.length && !selectedShareEntity) {
          //   setSelectedShareEntity(String(normalizedEntities[0].code));
          // }

          // Bookmarks from metadata
          const initialBookmarks = (meta.bookMarkFolders || []).map((b) => ({
            id: b.folderOrFileLink || b.id,
            name: b.folderFileName || b.name,
            module: b.moduleCode || b.moduleName,
            raw: b,
            bookmarked: true,
          }));
          setBookmarkedItems(initialBookmarks);
        }

        // fetch current folder items
        await fetchFolderAndFiles({ folderOrFileLink: currentLink, type: currentType });
      } catch (err) {
        console.error(err);
        toast.error("Failed to load page data", "error");
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [currentLink, currentType, fetchFolderAndFiles]);

  // Auto-select View action AFTER actionList is loaded (avoids stale state)
  useEffect(() => {
    if (!actionList || actionList.length === 0) return;

    const viewAction = actionList.find((a) => (a.name || "").toLowerCase() === "view");
    const viewId = viewAction?.id;

    if (viewId) {
      setAccessFacility((prev) => (prev ? prev : String(viewId)));
      console.log("Auto-selected accessFacility:", viewId);
    } else {
      setAccessFacility((prev) => (prev ? prev : ""));
      console.warn("No View action found in actionList");
    }
  }, [actionList]);

  // --- Search the File or Folder (debounced) ---
  const handleSearchChange = useCallback(
    (value) => {
      setFolderSearch(value);
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

      const v = value;
      searchTimerRef.current = setTimeout(() => {
        fetchFolderAndFiles({
          folderOrFileLink: currentLink,
          type: currentType,
          moduleCode: moduleFilter,
          searchText: v,
        });
      }, 350);
    },
    [currentLink, currentType, moduleFilter, fetchFolderAndFiles]
  );

  // --- Module change ---
  const handleModuleChange = (value) => {
    setModuleFilter(value);
    fetchFolderAndFiles({ folderOrFileLink: currentLink, type: currentType, moduleCode: value, searchText: folderSearch });
  };

  // --- Create folder ---
  const handleCreateFolder = async () => {
    if (!moduleCodeFolder) {
      toast.warning("Select module", "error");
      return;
    }
    if (!folderName.trim()) {
      toast.warning("Folder name is required", "error");
      return;
    }

    const folderDto = {
      folderUuid: currentLink || null,
      moduleCode: moduleCodeFolder,
      folderName: folderName.trim(),
      privacy: privacyFolder,
      tags: tagsFolder,
      description: descriptionFolder,
      actionCodes: [],
      type: currentType || "SELF",
      // parentLink: currentLink || null,
    };

    try {
      setIsLoading(true);
      const payload = encryptPayload(folderDto);

      const resp = await api.post("dms/createFolder", payload, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "text/plain",
        },
      });

      if (!resp || !resp.data) throw new Error("Invalid response from server");
      if (!resp.data.outcome) {
        toast.error(resp.data.message || "Folder could not be created", "error");
        return;
      }
      console.log(resp);
      
      toast.success(resp.data.data.message || "Folder created");

      await fetchFolderAndFiles({ folderOrFileLink: currentLink, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });

      setOpenFolderModal(false);
      setFolderName("");
      setModuleCodeFolder("");
      setPrivacyFolder("private");
      setTagsFolder("");
      setDescriptionFolder("");
    } catch (err) {
      console.error("createFolder error:", err);
      toast.error("Folder could not be created", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // --- Upload file ---
  const handleUploadFile = async () => {
    if (!moduleCodeUpload) {
      toast.warning("Select module", "error");
      return;
    }
    if (!uploadFile) {
      toast.warning("Choose a file first", "error");
      return;
    }
    const MAX_SIZE = 5 * 1024 * 1024;
    if (uploadFile.size > MAX_SIZE) {
      toast.warning("File size must be less than 5 MB", "error");
      return;
    }

    try {
      setIsLoading(true);

      const dto = {
        folderOrFileLink: currentLink || "",
        moduleCodeForUpload: moduleCodeUpload,
        privacyForUpload: privacyUpload,
        tagsForUpload: tagsUpload,
        descriptionForUpload: descriptionUpload,
        type: "CURRENT_TYPE_SELF",
      };

      const encryptedData = encryptPayload(dto);

      const formData = new FormData();
      formData.append("encryptedData", encryptedData);
      formData.append("file", uploadFile, uploadFile.name);

      const resp = await api.post("dms/uploadFileInFolder", formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": undefined,
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            toast.success(`Uploading... ${pct}%`, "info");
          }
        },
      });

      if (!resp?.data?.outcome) {
        toast.error(resp?.data?.message || "Upload failed", "error");
        return;
      }

      toast.success(resp.data.message || "Uploaded successfully", "success");

      await fetchFolderAndFiles({ folderOrFileLink: currentLink, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });

      setOpenUploadModal(false);
      setUploadFile(null);
      setModuleCodeUpload("");
      setPrivacyUpload("private");
      setTagsUpload("");
      setDescriptionUpload("");
    } catch (err) {
      console.error(err);
      toast.error("File could not be uploaded", "error");
    } finally {
      setIsLoading(false);
    }
  };

  // --- Menu handlers ---
  const handleMenuOpen = (event, item) => {
    event.stopPropagation();
    setMenuAnchorEl(event.currentTarget);
    setMenuForItem(item);
  };

  const handleMenuClose = (event) => {
    if (event) event.stopPropagation();
    setMenuAnchorEl(null);
    setMenuForItem(null);
  };

  // --- Rename modal handlers ---
  const openRenameModal = (item) => {
    setRenameTargetItem(item);
    setRenameValue(item?.name || "");
    setRenameModalOpen(true);
  };
  const closeRenameModal = () => {
    setRenameModalOpen(false);
    setRenameTargetItem(null);
    setRenameValue("");
  };

  // --- Delete modal handlers ---
  const openDeleteModal = (item) => {
    setDeleteTargetItem(item);
    setDeleteModalOpen(true);
  };
  const closeDeleteModal = () => {
    setDeleteModalOpen(false);
    setDeleteTargetItem(null);
  };

  const handleRenameConfirm = async () => {
    if (!renameTargetItem) return;

    // Defensive: only allow renaming folders
    if (renameTargetItem.type !== "folder") {
      toast.warning("Only folders can be renamed", "error");
      closeRenameModal();
      return;
    }

    const newName = (renameValue || "").trim();
    if (!newName || newName === renameTargetItem.name) {
      closeRenameModal();
      return;
    }

    try {
      setIsLoading(true);
      const resp = await api.get("dms/renameFolder", {
        params: { folderOrFileLink: renameTargetItem.id, newName },
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success(resp?.data?.message || "Renamed successfully", "success");

      await fetchFolderAndFiles({
        folderOrFileLink: currentLink,
        type: currentType,
        moduleCode: moduleFilter,
        searchText: folderSearch,
      });
      closeRenameModal();
    } catch (err) {
      console.error("Rename failed", err);
      toast.error("Rename failed", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTargetItem) return;

    try {
      setIsLoading(true);

      const resp = await api.post("dms/deleteFolderOrFile", null, {
        params: { folderOrFileLink: deleteTargetItem.id },
        headers: { Authorization: `Bearer ${token}` },
      });

      const parentLink = resp?.data?.data?.folderOrFileLink ?? currentLink;
      toast.success(resp?.data?.message || "Deleted successfully", "success");

      setPathStack((prev) => {
        const next = prev.filter((p) => p.id !== deleteTargetItem.id);
        if (prev.length && prev[prev.length - 1]?.id === deleteTargetItem.id) {
          const newTop = next[next.length - 1];
          const newLink = newTop ? newTop.id : null;
          setCurrentLink(newLink);
          fetchFolderAndFiles({ folderOrFileLink: newLink, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
        } else {
          fetchFolderAndFiles({ folderOrFileLink: currentLink, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
        }
        return next;
      });

      closeDeleteModal();
    } catch (err) {
      console.error("Delete failed", err);
      toast.error("Folder/File could not be deleted", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const openShareModal = async (item) => {
    const folderOrFileLink = item?.raw?.folderOrFileLink;
    if (!folderOrFileLink) return;

    setShareTargetItem(folderOrFileLink);
    setGeneratedLink(`${window.location.origin}/api/download?file=${encodeURIComponent("/mnt/data/03cd8f4d-029c-41e7-a173-f1320be8685e.png")}`);

    // 1. check if exists
    const check = await fetchIsApiKeyGenerated(folderOrFileLink);
   
    if (check.generated) {
      if (check.apiKey) {
        setApiKey(check.apiKey);
      } else {
        const gen = await fetchGenerateApiKey(folderOrFileLink);
        if (gen.success && gen.apiKey) setApiKey(gen.apiKey);
        else {
          const recheck = await fetchIsApiKeyGenerated(folderOrFileLink);
          if (recheck.generated && recheck.apiKey) setApiKey(recheck.apiKey);
        }
      }
    } else {
      const gen = await fetchGenerateApiKey(folderOrFileLink);
      if (gen.success && gen.apiKey) {
        setApiKey(gen.apiKey);
      } else {
        const recheck = await fetchIsApiKeyGenerated(folderOrFileLink);
        if (recheck.generated && recheck.apiKey) setApiKey(recheck.apiKey);
      }
    }
    setShareModalOpen(true);
  };

  const closeShareModal = () => {
    setShareModalOpen(false);
    setShareTargetItem(null);
    setShareMode("API");
    setIndividualRecipient("");
  };

  const handleShare = (item) => {
    openShareModal(item);
  };

  // --- Check if API key exists (axios)
  const fetchIsApiKeyGenerated = async (folderOrFileLink) => {
    if (!folderOrFileLink) return { generated: false, apiKey: null };

    try {
      setIsLoading(true);
      const resp = await api.get("DMSAjax/isApiKeyGenerated", {
        params: { folderOrFileLink },
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = resp?.data;

      if (data === true || data === false) {
        return { generated: data, apiKey: null };
      }

      if (typeof data === "object" && data !== null) {
        if (data.apiKey) return { generated: true, apiKey: data.apiKey };
        if (data.generated !== undefined) return { generated: !!data.generated, apiKey: data.apiKey || null };
        if (data.data && data.data.apiKey) return { generated: true, apiKey: data.data.apiKey };
        return { generated: true, apiKey: JSON.stringify(data) }; // fallback
      }

      return { generated: false, apiKey: null };
    } catch (err) {
      console.error("isApiKeyGenerated error", err);
      toast.error("Failed to check API key existence", "error");
      return { generated: false, apiKey: null, error: err?.message || String(err) };
    } finally {
      setIsLoading(false);
    }
  };

  // --- Generate API key (axios) ---
  const fetchGenerateApiKey = async (folderOrFileLink, actions = "") => {
    if (!folderOrFileLink) return { success: false, apiKey: null, error: "missing folderOrFileLink" };

    try {
      setIsLoading(true);
      const params = { folderOrFileLink };
      if (actions) params.actions = actions;

      const resp = await api.get("DMSAjax/generateApiKey", {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = resp?.data;

      if (!data) return { success: false, apiKey: null, raw: data };
      if (data.apiKey) return { success: true, apiKey: data.apiKey };
      if (data.data && data.data.apiKey) return { success: true, apiKey: data.data.apiKey };

      if (typeof data === "object") return { success: true, apiKey: JSON.stringify(data) };
      if (typeof data === "string") return { success: true, apiKey: data };

      return { success: false, apiKey: null };
    } catch (err) {
      console.error("generateApiKey error", err);
      toast.error("Failed to generate API key", "error");
      return { success: false, apiKey: null, error: err?.message || String(err) };
    } finally {
      setIsLoading(false);
    }
  };

  // --- Regenerate API key (called by Re-Generate button) ---
  const regenerateApiKey = async () => {
    if (!accessFacility) {
      toast.warning("Please select access before regenerating API key", "warning");
      return;
    }
    if (!shareTargetItem) {
      toast.warning("No file/folder selected", "error");
      return;
    }

    try{
      setIsLoading(true);
      const gen = await fetchGenerateApiKey(shareTargetItem, accessFacility);
      if (gen.success && gen.apiKey) {
        setApiKey(gen.apiKey);
        toast.success("API Key regenerated", "success");
      } else {
        toast.error("Failed to regenerate API key: " + (gen.error || "unknown"), "error");
      }
    }catch (err) {
      console.error("regenerateApiKey error", err);
      toast.error("Failed to check API key existence", "error");
      return { generated: false, apiKey: null, error: err?.message || String(err) };
    } finally {
      setIsLoading(false);
    }
  };

  // copy helper
  const copyToClipboard = async (text, successMessage = "Copied to clipboard") => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(successMessage, "success");
    } catch (err) {
      console.error("copy failed", err);
      toast.error("Could not copy to clipboard", "error");
    }
  };

  const toggleProfileChecked = (profileKey) => {
    setShareEntityData(prev => {
      const profiles = prev.profiles.map(p => p.key === profileKey ? { ...p, checked: !p.checked } : p);
      setCheckAll(profiles.every(x => x.checked));
      return { ...prev, profiles };
    });
  };

  const setProfileActions = (profileKey, newActionsArray) => {
    setShareEntityData(prev => {
      const profiles = prev.profiles.map(p => p.key === profileKey ? { ...p, actions: newActionsArray } : p);
      return { ...prev, profiles };
    });
  };

  const handleCheckAll = (checked) => {
    setCheckAll(checked);
    setShareEntityData(prev => ({
      ...prev,
      profiles: prev.profiles.map(p => ({ ...p, checked })),
    }));
  };



  const loadDataByShareEntity = async (entityCode) => {
    if (!entityCode) {
      toast.warning("Please select share entity", "warning");
      return;
    }
    if (!shareTargetItem) {
      toast.warning("No file/folder selected", "warning");
      return;
    }

    try {
      setIsLoading(true);
      const resp = await api.get("DMSAjax/getDataByShareEntityCode", {
        params: {
          shareEntityCode: entityCode,
          folderOrFileLink: shareTargetItem,
          scope: true,
        },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!resp || !resp.data) throw new Error("Invalid response from server");

      if (!resp.data.outcome) {
        toast.error(resp.data.message || "Could not load share entity data", "error");
        return;
      }

      const payload = resp.data.data || {};
      // expected shape: { allActions: [...], profiles: [...] }
      const allActions = payload.allActions || [];
      const profilesRaw = payload.profiles || [];

      // normalize profiles to hold local UI state
      const profiles = (profilesRaw || []).map((p, idx) => ({
        key: `${p.profileId}-${idx}`,
        profileId: p.profileId,
        profileName: p.profileName,
        profileCode: p.profileCode,
        actions: Array.isArray(p.actions) ? p.actions.map(String) : [], // store as strings
        checked: !!p.isAllReadyShared,
      }));

      setShareEntityData({ allActions, profiles });
      setCheckAll(profiles.length > 0 && profiles.every(p => p.checked));
    } catch (err) {
      console.error("loadDataByShareEntity error", err);
      toast.error("Failed to load entity data", "error");
    } finally {
      setIsLoading(false);
    }
  };


  const shareFileOrFolder = async () => {
    try {
      if (!selectedShareEntity) {
        toast.warning("Please select share entity", "warning");
        return;
      }
      if (!shareTargetItem) {
        toast.warning("No file/folder selected", "error");
        return;
      }

      // collect selected profiles
      const profiles = (shareEntityData.profiles || [])
        .filter((p) => p.checked)
        .map((p) => ({
          profileId: p.profileId,
          actions: (p.actions || []).map(String),
          profileCode: p.profileCode,
        }));

      if (profiles.length === 0) {
        toast.warning("Please select at least one profile", "warning");
        return;
      }

      const missingActions = profiles.find((p) => !p.actions || p.actions.length === 0);
      if (missingActions) {
        toast.warning("Please select at least one action for each selected profile", "warning");
        return;
      }

      const shareData = {
        fileFolderLink: shareTargetItem,
        profiles,
        shareEntityCode: selectedShareEntity,
      };

      pendingSharePayloadRef.current = shareData;

      setConfirmTitle("Confirm share");
      setConfirmDescription(`Are you sure you want to share this file/folder with ${profiles.length} profile(s)?`);
      setConfirmOpen(true);
    } catch (err) {
      console.error("prepare share failed", err);
      toast.error("Failed to prepare share", "error");
    }
  };

  const doShareAfterConfirm = async () => {
    setConfirmOpen(false);

    const shareData = pendingSharePayloadRef.current;
    if (!shareData) {
      toast.error("Nothing to share", "error");
      return;
    }

    try {
      const shareDataStr = JSON.stringify(shareData);

      let shareDataBase64;
      try {
        shareDataBase64 = window.btoa(unescape(encodeURIComponent(shareDataStr)));
      } catch (err) {
        try {
          shareDataBase64 = window.btoa(shareDataStr);
        } catch (e) {
          console.error("Base64 encode failed", e);
          toast.error("Failed to encode share payload", "error");
          return;
        }
      }

      setIsLoading(true);

      const form = new URLSearchParams();
      form.append("shareEntityData", shareDataBase64);
      form.append("folderOrFileLink", shareTargetItem);

      const resp = await api.post("dms/shareEntitiesModalData", form, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
      });

      if (!resp || !resp.data) {
        toast.error("No response from server", "error");
        return;
      }

      if (resp.data.outcome === false) {
        toast.error( "Share failed", "error");
        return;
      }

      toast.success("Shared successfully", "success");
      setShareModalOpen(false);

      setShareEntityData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          profiles: (prev.profiles || []).map((p) => ({
            ...p,
            checked: false,
            actions: [],
          })),
        };
      });

    setSelectedShareEntity("");
    setCheckAll(false);


    } catch (err) {
      console.error("share API failed", err);
      const errMsg = err?.response?.data?.message || err?.message || "Failed to share";
      toast.error(errMsg, "error");
    } finally {
      setIsLoading(false);
      pendingSharePayloadRef.current = null;
    }
  };

  // update access facility (demo). Replace with backend call.
  const updateAccessFacilities = async () => {
    try {
      toast.success("Access facilities updated", "success");
      setShareModalOpen(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to update access facilities", "error");
    }
  };

  // grant individual access (demo)
  const grantIndividualAccess = async () => {
    if (!individualRecipient.trim()) {
      toast.error("Enter email or username", "error");
      return;
    }
    try {
      // call backend to give access: api.post("dms/grantAccess", {...})
      toast.success(`Access granted to ${individualRecipient}`, "success");
      setIndividualRecipient("");
      setShareModalOpen(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to grant access", "error");
    }
  };

  const handleDownload = async (item) => {
    handleMenuClose();
    try {
      setIsLoading(true);
      const params = { fileLink: item.id };
      const resp = await api.get("dms/downloadFile", {
        params,
        responseType: "blob",
        headers: { Authorization: `Bearer ${token}` },
      });

      const blob = resp.data;
      if (blob && blob.type && blob.type.indexOf("application/json") !== -1) {
        const text = await blob.text();
        try {
          const json = JSON.parse(text);
          toast.error(json?.message || "Server returned an error while preparing download", "error");
        } catch {
          toast.error("Download failed (server returned non-zip content)", "error");
        }
        return;
      }

      const sizeKb = (blob.size || 0) / 1024;
      if (!blob.size || sizeKb < 1) {
        toast.warning("Downloaded file is empty. Please check and or try again.", "error");
        console.warn("Downloaded blob size (KB):", sizeKb, resp);
        return;
      }

      const contentDisposition = resp.headers && (resp.headers["content-disposition"] || resp.headers["Content-Disposition"]);
      let filename = "";
      if (contentDisposition) {
        const match = contentDisposition.match(/filename\*?=(?:UTF-8'')?["']?([^;"']+)["']?/i);
        if (match && match[1]) filename = decodeURIComponent(match[1].replace(/["']/g, ""));
      }
      if (!filename) {
        filename = item.type === "folder" ? `${item.name || "folder"}.zip` : item.name || "download";
      }

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      toast.success("Download started", "success");
    } catch (err) {
      console.error("Download failed", err);
      toast.error("Download failed", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpen = async (item) => {
    handleMenuClose();

    // folder behaviour unchanged
    if (item.type === "folder") {
      setPathStack((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.id === item.id) return prev;
        return [...prev, { id: item.id, name: item.name }];
      });
      setCurrentLink(item.id);
      fetchFolderAndFiles({ folderOrFileLink: item.id, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
      return;
    }

    try {
      setIsLoading(true);
      const raw = item.raw || {};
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
        toast.error("Invalid response from server", "error");
        return;
      }

      if (!resp.data.outcome) {
        toast.error(resp.data.message || "Unable to view document", "error");
        return;
      }

      const base64Src = resp.data.data;
      if (!base64Src || typeof base64Src !== "string") {
        if (typeof resp.data.data === "string" && resp.data.data.startsWith("/")) {
          window.open(resp.data.data, "_blank");
          return;
        }

        toast.error("Server did not return document data", "error");
        return;
      }

      const match = base64Src.match(/^data:(.+);base64,(.*)$/s);
      if (!match) {
        if (base64Src.startsWith("http") || base64Src.startsWith("/")) {
          window.open(base64Src, "_blank");
          return;
        }
        toast.error("Received unexpected document format", "error");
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
      toast.error("Could not open document", "error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyLinkForApiKey = async (item) => {
    handleMenuClose();
    const link = `${window.location.origin}/public-file-access?folderOrFileLink=${item.id}`; // adapt to your backend
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Link copied to clipboard", "success");
    } catch (err) {
      console.error("clipboard error", err);
      toast.error("Could not copy link", "error");
    }
  };

  // --- Bookmark toggle (keeps optimistic UI) ---
  const toggleBookmark = async (item) => {
    const wasBookmarked = !!item.bookmarked;
    setItems((prev) => (prev || []).map((it) => (it.id === item.id ? { ...it, bookmarked: !it.bookmarked } : it)));
    setBookmarkedItems((prev) => {
      if (wasBookmarked) {
        return (prev || []).filter((b) => b.id !== item.id);
      } else {
        const newBm = { id: item.id, name: item.name, module: item.module, raw: item.raw, bookmarked: true };
        const merged = Array.from(new Map([...(prev || []).map((b) => [b.id, b]), [newBm.id, newBm]]).values());
        return merged;
      }
    });

    try {
      setIsLoading(true);
      const resp = await api.get("dms/markAsFavourite", {
        params: { folderOrFileLink: item.id },
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!resp?.data?.outcome) {
        toast.error(resp?.data?.message || "Could not update bookmark", "error");
        await fetchFolderAndFiles({ folderOrFileLink: currentLink, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
        return;
      }
    } catch (err) {
      console.error("bookmark persist error:", err);
      toast.error("Could not update bookmark on server", "error");
      await fetchFolderAndFiles({ folderOrFileLink: currentLink, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
    }
    finally{
      setIsLoading(false);
    }
  };

  // --- Breadcrumb navigation handlers ---
  const goBack = () => {
    setPathStack((prev) => {
      if (!prev || prev.length === 0) {
        setCurrentLink(null);
        fetchFolderAndFiles({ folderOrFileLink: null, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
        return [];
      }
      const next = prev.slice(0, prev.length - 1);
      const newTop = next[next.length - 1];
      const newLink = newTop ? newTop.id : null;
      setCurrentLink(newLink);
      fetchFolderAndFiles({ folderOrFileLink: newLink, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
      return next;
    });
  };

  const goToBreadcrumb = (index) => {
    setPathStack((prev) => {
      const next = prev.slice(0, index + 1);
      const target = next[next.length - 1];
      const newLink = target ? target.id : null;
      setCurrentLink(newLink);
      fetchFolderAndFiles({ folderOrFileLink: newLink, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
      return next;
    });
  };

  const goHome = () => {
    setPathStack([]);
    setCurrentLink(null);
    fetchFolderAndFiles({ folderOrFileLink: null, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
  };

  // cleanup search timer
  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  // filtered bookmarks
  const filteredBookmarks = (bookmarkedItems || []).filter((b) =>
    (b.name || "").toLowerCase().includes(bookmarkSearch.toLowerCase())
  );

  // handle clicking bookmark list item (navigate)
  const handleItemClick = (item) => {
    if (item.type === "folder") {
      // push onto stack and navigate
      setPathStack((prev) => {
        const last = prev[prev.length - 1];
        if (last && last.id === item.id) return prev;
        return [...prev, { id: item.id, name: item.name }];
      });
      setCurrentLink(item.id);
      fetchFolderAndFiles({ folderOrFileLink: item.id, type: currentType, moduleCode: moduleFilter, searchText: folderSearch });
    } else {
      console.log("file clicked", item);
    }
  };

  return (
    <>
      {isLoading && <PageLoader />}
    <Box className="dms-page">
      <Box className="dms-shell">
        {/* Top controls */}
        <Box className="left-right-layout">
          <Box className="left-column">
            {/* CREATE CARD */}
            <Card className="panel-card create-card" sx={{ width: "100%" }}>
              <Box display="flex" alignItems="center" width="100%" justifyContent="space-between">
                <Box>
                  <Typography variant="h5" fontWeight={700}>My Cloud</Typography>
                </Box>

                <Box display="flex" gap={1}>
                  <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenFolderModal(true)}> Create</Button>
                  <Button variant="contained" color="secondary" startIcon={<CloudUploadIcon />} onClick={() => setOpenUploadModal(true)}>&nbsp; Upload</Button>
                </Box>
              </Box>
            </Card>

            {/* FOLDER LIST CARD */}
            <Card className="panel-card folderlist-card" sx={{ mt: 2 }}>
              <Box>
                {/* Breadcrumb + Back */}
                <Box
                  display="flex"
                  alignItems="center"
                  justifyContent="flex-end"
                  mb={2}
                  gap={1}
                >
                  <IconButton
                    size="small"
                    onClick={(e) => {
                      e.stopPropagation();
                      goBack();
                    }}
                    disabled={pathStack.length === 0}
                  >
                    {/* <ArrowBackIcon /> */}
                  </IconButton>

                  <Breadcrumbs aria-label="breadcrumb" separator="›" sx={{ alignItems: "center" }}>
                    <MuiLink
                      component="button"
                      underline="hover"
                      color={pathStack.length === 0 ? "text.primary" : "inherit"}
                      onClick={() => {
                        goHome();
                      }}
                      sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
                    >
                      <span style={{ marginLeft: 6 }}>Home</span>
                    </MuiLink>

                    {pathStack.map((p, idx) => {
                      const isLast = idx === pathStack.length - 1;
                      return (
                        <MuiLink
                          key={p.id}
                          component="button"
                          underline="hover"
                          color={isLast ? "text.primary" : "inherit"}
                          onClick={() => {
                            goToBreadcrumb(idx);
                          }}
                          sx={{
                            maxWidth: 220,
                            textOverflow: "ellipsis",
                            overflow: "hidden",
                            whiteSpace: "nowrap",
                            display: "inline-block",
                          }}
                        >
                          {p.name}
                        </MuiLink>
                      );
                    })}
                  </Breadcrumbs>
                </Box>

                {/* All Folders & Files */}
                <Box mb={3}>
                  <Typography variant="h6" fontWeight={600} mb={2}>
                    All Folders & Files
                  </Typography>

                  <Box display="flex" gap={2} flexWrap="wrap" alignItems="center">
                    {/* Search Box */}
                    <TextField
                      size="small"
                      placeholder="Search files & folders..."
                      value={folderSearch}
                      onChange={(e) => handleSearchChange(e.target.value)}
                      sx={{ flex: 1, minWidth: 280 }}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <FolderIcon />
                          </InputAdornment>
                        ),
                        endAdornment: folderSearch && (
                          <InputAdornment position="end">
                            <IconButton size="small" onClick={() => { setFolderSearch(""); handleSearchChange(""); }}>
                              <CloseIcon />
                            </IconButton>
                          </InputAdornment>
                        ),
                      }}
                    />

                    {/* Module Filter */}
                    <FormControl size="small" sx={{ minWidth: 200 }}>
                      <Select displayEmpty value={moduleFilter} onChange={(e) => handleModuleChange(e.target.value)}>
                        <MenuItem value="">
                          <em>All Modules</em>
                        </MenuItem>
                        {moduleList.map((m) => (
                          <MenuItem key={m.moduleCode} value={m.moduleCode}>
                            {m.moduleName}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Box>
                </Box>

                {/* Content: loading spinner or grid */}
                {/* {isLoading ? (
                  <Box display="flex" justifyContent="center" py={6}><CircularProgress /></Box>
                ) : ( */}
                  <Box className="folder-grid-wrap">
                    <Grid container spacing={2}>
                      {items.length === 0 ? (
                        <Grid item xs={12}>
                          <Typography variant="body2" sx={{ opacity: 0.7 }}>No folders or files found.</Typography>
                        </Grid>
                      ) : items.map((item) => (
                        <Grid item xs={12} sm={4} md={4} lg={4} key={item.id}>
                          <Card
                            className="file-card"
                            sx={{
                              p: 3,
                              height: "100%",
                              display: "flex",
                              flexDirection: "column",
                              transition: "0.3s",
                              cursor: "pointer",
                              "&:hover": { boxShadow: 6, transform: "translateY(-4px)" },
                            }}
                            onClick={() => handleItemClick(item)}
                          >
                            <Box>
                              {/* Top Row: Icon + Name + Menu */}
                              <Box sx={{ display: "flex", alignItems: "flex-start", mb: 2 }}>
                                <Box sx={{ fontSize: 48, color: "#1976d2" }}>{item.icon}</Box>
                                <Box sx={{ ml: 2, flexGrow: 1, minWidth: 0 }}>
                                  <Typography variant="h6" Wrap sx={{ fontWeight: 600, fontSize: "1rem" }}>{item.name}</Typography>
                                  <Typography variant="body2" color="text.secondary">{item.module}</Typography>
                                </Box>

                                {/* More menu button */}
                                <IconButton
                                  size="small"
                                  onClick={(e) => handleMenuOpen(e, item)}
                                  aria-controls={isMenuOpen ? 'item-menu' : undefined}
                                  aria-haspopup="true"
                                  aria-expanded={isMenuOpen ? 'true' : undefined}
                                >
                                  <MoreVertIcon />
                                </IconButton>

                                <Menu
                                  id="item-menu"
                                  anchorEl={menuAnchorEl}
                                  open={isMenuOpen}
                                  onClose={(e) => handleMenuClose(e)}
                                  onClick={(e) => e.stopPropagation()}
                                  anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                                  transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                                >
                                  <MenuItem onClick={(e) => { e.stopPropagation(); handleMenuClose(); openDeleteModal(menuForItem);}}>
                                    <ListItemIcon><DeleteIcon fontSize="small" /></ListItemIcon>
                                    <ListItemText>Delete</ListItemText>
                                  </MenuItem>

                                  <MenuItem onClick={(e) => { e.stopPropagation(); handleMenuClose(); handleShare(menuForItem); }}>
                                    <ListItemIcon><ShareIcon fontSize="small" /></ListItemIcon>
                                    <ListItemText>Share</ListItemText>
                                  </MenuItem>

                                  <MenuItem disabled={!menuForItem || menuForItem.type !== "folder"}
                                    onClick={(e) => {e.stopPropagation(); handleMenuClose();
                                      if (menuForItem && menuForItem.type === "folder") openRenameModal(menuForItem);
                                    }}
                                  >
                                    <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
                                    <ListItemText>Rename</ListItemText>
                                  </MenuItem>

                                  <MenuItem onClick={() => handleDownload(menuForItem)}>
                                    <ListItemIcon><GetAppIcon fontSize="small" /></ListItemIcon>
                                    <ListItemText>Download</ListItemText>
                                  </MenuItem>

                                  <MenuItem onClick={() => handleOpen(menuForItem)}>
                                    <ListItemIcon><OpenInNewIcon fontSize="small" /></ListItemIcon>
                                    <ListItemText>Open</ListItemText>
                                  </MenuItem>

                                  <MenuItem onClick={() => handleCopyLinkForApiKey(menuForItem)}>
                                    <ListItemIcon><LinkIcon fontSize="small" /></ListItemIcon>
                                    <ListItemText>Copy Link For Access By API Key</ListItemText>
                                  </MenuItem>
                                </Menu>
                              </Box>

                              {/* Meta Info */}
                              <Box sx={{ mt: 2, fontSize: "0.9rem", color: "#555" }}>
                                <Box>
                                  <div><strong>Date:</strong> {item.date}</div>
                                  <div><strong>Size:</strong> {item.size}</div>
                                </Box>
                                <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                  <Typography variant="caption" color="text.secondary">By {item.createdBy || "You"}</Typography>
                                  <IconButton
                                    size="small"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleBookmark(item);
                                    }}
                                  >
                                    {item.bookmarked ? <BookmarkIcon color="primary" /> : <BookmarkBorderIcon />}
                                  </IconButton>
                                </Box>
                              </Box>

                              {/* Optional: Tags */}
                              {item.tags && (
                                <Box sx={{ mt: 2 }}>
                                  <Typography variant="caption" color="primary">#{item.tags.replace(/,/g, " #")}</Typography>
                                </Box>
                              )}
                            </Box>
                          </Card>
                        </Grid>
                      ))}
                    </Grid>
                  </Box>
                {/* )} */}
              </Box>
            </Card>
          </Box>

          {/* RIGHT: bookmark card */}
          <Box className="right-column" sx={{ ml: 2 }}>
            <Card className="panel-card bookmark-card">
              <Box>
                <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
                  <Typography variant="h6" fontWeight={600}>Bookmark</Typography>
                  <Button variant="outlined" startIcon={<BookmarkIcon />}>Bookmarks</Button>
                </Box>

                <TextField size="small" placeholder="Search bookmarks..." fullWidth value={bookmarkSearch} onChange={(e) => setBookmarkSearch(e.target.value)} sx={{ mb: 1 }} />
                <Divider sx={{ mb: 1 }} />

                <List sx={{ maxHeight: 420, overflow: "auto" }}>
                  {filteredBookmarks.length === 0 ? (
                    <Typography variant="body2" sx={{ opacity: 0.6 }}>No bookmarks yet.</Typography>
                  ) : filteredBookmarks.map((bm) => (
                    <ListItem key={bm.id} button onClick={() => handleItemClick(bm)}>
                      <BookmarkIcon fontSize="small" sx={{ mr: 1 }} />
                      <ListItemText primary={bm.name} secondary={bm.module || bm.moduleName} />
                    </ListItem>
                  ))}
                </List>
              </Box>
            </Card>
          </Box>
        </Box>

        {/* CREATE FOLDER MODAL */}
        <Modal open={openFolderModal} onClose={() => setOpenFolderModal(false)}>
          <Box className="modal-box">
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
              <Typography variant="h6">Create Folder</Typography>
              <IconButton onClick={() => setOpenFolderModal(false)}><CloseIcon /></IconButton>
            </Box>

            <FormControl fullWidth size="small" sx={{ mt: 1 }}>
              <Select value={moduleCodeFolder} onChange={(e) => setModuleCodeFolder(e.target.value)} displayEmpty>
                <MenuItem value=""><em>Select Module</em></MenuItem>
                {moduleList.map((m) => (
                  <MenuItem key={m.moduleCode} value={m.moduleCode}>{m.moduleName}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField fullWidth size="small" label="Folder Name *" sx={{ mt: 2 }} value={folderName} onChange={(e) => setFolderName(e.target.value)} />

            <Box sx={{ mt: 2 }}>
              <Typography fontSize={13} fontWeight={500}>Privacy *</Typography>
              <RadioGroup row value={privacyFolder} onChange={(e) => setPrivacyFolder(e.target.value)}>
                <FormControlLabel value="private" control={<Radio />} label="Private" />
                <FormControlLabel value="public" control={<Radio />} label="Public" />
              </RadioGroup>
            </Box>

            <TextField fullWidth size="small" label="Tags (use # like #tag1 #tag2)" sx={{ mt: 2 }} value={tagsFolder} onChange={(e) => setTagsFolder(e.target.value)} />
            <TextField fullWidth multiline rows={3} size="small" label="Description" sx={{ mt: 2 }} value={descriptionFolder} onChange={(e) => setDescriptionFolder(e.target.value)} />

            <Box mt={3} textAlign="right">
              <Button variant="contained" onClick={handleCreateFolder} sx={{ mr: 1 }}>Create</Button>
              <Button variant="contained" onClick={() => setOpenFolderModal(false)} color="error">Close</Button>
            </Box>
          </Box>
        </Modal>

        {/* UPLOAD FILE MODAL */}
        <Modal open={openUploadModal} onClose={() => setOpenUploadModal(false)}>
          <Box className="modal-box">
            <Box display="flex" justifyContent="space-between" alignItems="center" mb={1}>
              <Typography variant="h6">Upload File</Typography>
              <IconButton onClick={() => setOpenUploadModal(false)}><CloseIcon /></IconButton>
            </Box>

            <Box sx={{ mt: 1 }}>
              <Typography fontSize={13} fontWeight={500} sx={{ mb: 0.5 }}>Upload File</Typography>
              <Button variant="outlined" component="label" fullWidth>
                {uploadFile ? uploadFile.name : "Choose File"}
                <input hidden type="file" onChange={(e) => setUploadFile(e.target.files[0] || null)} />
              </Button>
            </Box>

            <FormControl fullWidth size="small" sx={{ mt: 2 }}>
              <Typography fontSize={13} fontWeight={500} sx={{ mb: 0.5 }}>Modules</Typography>
              <Select value={moduleCodeUpload} onChange={(e) => setModuleCodeUpload(e.target.value)} displayEmpty>
                <MenuItem value=""><em>Select Module</em></MenuItem>
                {moduleList.map((m) => (
                  <MenuItem key={m.moduleCode} value={m.moduleCode}>{m.moduleName}</MenuItem>
                ))}
              </Select>
            </FormControl>

            <Box sx={{ mt: 2 }}>
              <Typography fontSize={13} fontWeight={500}>Privacy *</Typography>
              <RadioGroup row value={privacyUpload} onChange={(e) => setPrivacyUpload(e.target.value)}>
                <FormControlLabel value="private" control={<Radio />} label="Private" />
                <FormControlLabel value="public" control={<Radio />} label="Public" />
              </RadioGroup>
            </Box>

            <TextField fullWidth size="small" label="Tags (use # like #tag1 #tag2)" sx={{ mt: 2 }} value={tagsUpload} onChange={(e) => setTagsUpload(e.target.value)} />
            <TextField fullWidth multiline rows={3} size="small" label="Description" sx={{ mt: 2 }} value={descriptionUpload} onChange={(e) => setDescriptionUpload(e.target.value)} />

            <Box mt={3} textAlign="right">
              <Button variant="contained" sx={{ mr: 1 }} onClick={handleUploadFile}>Upload</Button>
              <Button variant="contained" onClick={() => setOpenUploadModal(false)} color="error">Close</Button>
            </Box>
          </Box>
        </Modal>

        {/* Rename Dialog */}
        <Dialog open={renameModalOpen} onClose={closeRenameModal} fullWidth maxWidth="xs" onClick={(e) => e.stopPropagation()}>
          <DialogTitle>Rename <strong>{renameTargetItem?.name}</strong></DialogTitle>

          <DialogContent dividers>
            <Box display="flex" alignItems="center" gap={2} mb={1}>
              <Box sx={{ width: 72, height: 72, borderRadius: 1, overflow: "hidden", bgcolor: "#f5f5f5", display: "flex", alignItems: "center", justifyContent: "center" }}>
              </Box>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>{renameTargetItem?.name}</Typography>
                <Typography variant="caption" color="text.secondary">{renameTargetItem?.module}</Typography>
              </Box>
            </Box>

            <TextField
              autoFocus
              margin="dense"
              label="New name"
              type="text"
              fullWidth
              variant="outlined"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleRenameConfirm();
                }
              }}
            />
          </DialogContent>

          <DialogActions>
            <Button onClick={closeRenameModal} variant="contained" color="error">Cancel</Button>
            <Button onClick={handleRenameConfirm} variant="contained">Rename</Button>
          </DialogActions>
        </Dialog>

        {/* Delete Dialog */}
        <Dialog open={deleteModalOpen} onClose={closeDeleteModal} fullWidth maxWidth="xs">
          <DialogTitle>Delete <strong>{deleteTargetItem?.name}</strong></DialogTitle>

          <DialogContent dividers>
            <Box mb={1}>
              <Typography variant="body1">Are you sure you want to delete:</Typography>

              <Box mt={2} display="flex" alignItems="center" gap={2}>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                    {deleteTargetItem?.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {deleteTargetItem?.module}
                  </Typography>
                </Box>
              </Box>
            </Box>
          </DialogContent>

          <DialogActions>
            <Button onClick={closeDeleteModal} color="error" variant="contained">Cancel</Button>
            <Button onClick={handleDeleteConfirm} variant="contained">Delete</Button>
          </DialogActions>
        </Dialog>

        {/* SHARE MODAL */}
        <Dialog open={shareModalOpen} onClose={closeShareModal} fullWidth maxWidth="md">
          <DialogTitle>Share Folder/File</DialogTitle>

          <DialogContent dividers>
            <Box>
              {/* Mode radios */}
              <Box display="flex" gap={3} mb={2}>
                <FormControlLabel
                  control={<Radio checked={shareMode === "API"} onChange={() => setShareMode("API")} />}
                  label="Share through API Key"
                />
                {/* <FormControlLabel
                  control={<Radio checked={shareMode === "LINK"} onChange={() => setShareMode("LINK")} />}
                  label="Anyone with the link"
                /> */}
                <FormControlLabel
                  control={<Radio checked={shareMode === "INDIVIDUAL"} onChange={() => setShareMode("INDIVIDUAL")} />}
                  label="Individual"
                />
              </Box>

              {/* API Key mode */}
              {shareMode === "API" && (
                <>
                <Box>
                  <Box display="flex" gap={2} mb={2}>
                    <Button variant="contained" onClick={regenerateApiKey} disabled={!accessFacility}>Re-Generate API Key</Button>
                    <Button variant="outlined" onClick={() => copyToClipboard(apiKey || shareTargetItem || "", "API Key copied")} disabled={!accessFacility}>Copy API Key</Button>
                  </Box>

                  <Box display="flex" gap={2} alignItems="center" mt={1}>
                    <TextField
                      size="small"
                      label="API Key"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      sx={{ width: "70%" }}
                    />

                    <FormControl size="small" sx={{ width: "30%" }}>
                      <Select
                        value={accessFacility}
                        onChange={(e) => setAccessFacility(e.target.value)}
                        displayEmpty
                      >
                        <MenuItem value="" disabled>Select access</MenuItem>

                        {actionList
                          .filter((act) => (act.name || "").toLowerCase() === "view")
                          .map((act) => (
                            <MenuItem key={act.id } value={act.id}>
                              {act.name}
                            </MenuItem>
                          ))}
                      </Select>
                    </FormControl>
                  </Box>
                </Box>

              

              <Box display="flex" justifyContent="flex-end" gap={2} mt={2}>
                <Button color= "error" variant="contained" onClick={closeShareModal}>Close</Button>
              </Box>

              </>
                
              )}

              

              {/* Link mode */}
              {/* {shareMode === "LINK" && (
                <Box>
                  <Typography variant="body2" sx={{ mb: 1 }}>Shareable link (anyone with this link can access):</Typography>
                  <Box display="flex" gap={1} alignItems="center" mb={2}>
                    <TextField fullWidth size="small" value={generatedLink} onChange={(e) => setGeneratedLink(e.target.value)} />
                    <Button variant="outlined" onClick={() => copyToClipboard(generatedLink, "Link copied")}>Copy Link</Button>
                  </Box>

                  <Typography variant="caption" color="text.secondary">Tip: Use your backend to generate short-lived signed URLs for better security.</Typography>
                </Box>
              )} */}

              {/* Individual mode */}
              {shareMode === "INDIVIDUAL" && (
              <Box>
                {/* Top row: Share Entity select (you already have), Recipient input + Add buttons */}
                <Box display="flex" gap={2} mb={1} alignItems="center">
                  <FormControl size="small" sx={{ minWidth: 220 }}>
                    <Select
                      value={selectedShareEntity}
                      onChange={(e) => setSelectedShareEntity(e.target.value)}
                      displayEmpty
                    >
                      <MenuItem value=""><em>Select</em></MenuItem>
                      {shareEntities.map((en) => (
                        <MenuItem key={String(en.code)} value={String(en.code)}>{en.name}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>

                  <Button
                    variant="outlined"
                    onClick={() => loadDataByShareEntity(selectedShareEntity)}
                    disabled={!selectedShareEntity || loadingShareEntity}
                  >
                    {loadingShareEntity ? "Loading..." : "Load"}
                  </Button>

                  {/* <TextField
                    size="small"
                    placeholder="Enter email or username"
                    value={individualRecipient}
                    onChange={(e) => setIndividualRecipient(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") grantIndividualAccess(); }}
                    sx={{ flex: 1 }}
                  />
                  <Button variant="contained" onClick={grantIndividualAccess}>Add</Button>
                  <Button variant="outlined" onClick={() => setIndividualRecipient("")}>Clear</Button> */}
                </Box>

                {/* Table header */}
                <Box sx={{ borderTop: "1px solid #ddd", mt: 1, mb: 1 }} />
                <Box display="flex" alignItems="center" px={1} py={0.5} sx={{ background: "#5f8fddff", color: "#fff", fontWeight: 600 }}>
                  <Box sx={{ width: 40, textAlign: "center" }}>
                    <input id="allCheck" type="checkbox" checked={checkAll} onChange={(e) => handleCheckAll(e.target.checked)} />
                  </Box>
                  <Box sx={{ width: 60, textAlign: "left", pl: 1 }}>Sl No</Box>
                  <Box sx={{ width: 200, textAlign: "left" }}>Share-to</Box>
                  <Box sx={{ width: 120, textAlign: "left" }}>Type</Box>
                  <Box sx={{ width: 300, textAlign: "left" }}>Access Facilities</Box>
                  <Box sx={{ width: 48 }} />
                </Box>


                {/* Rows */}
                <Box sx={{ maxHeight: 260, overflow: "auto", border: "1px solid #eee", borderTop: "none" }}>
                  {shareEntityData.profiles.length === 0 ? (
                    <Box p={2}><Typography variant="body2" color="text.secondary">No profiles loaded. Click Load to fetch.</Typography></Box>
                  ) : (
                    shareEntityData.profiles.map((p, idx) => (
                      <Box key={p.key} display="flex" alignItems="center" px={1} py={1} sx={{ borderBottom: "1px solid #f0f0f0" }}>
                        {/* checkbox */}
                        <Box sx={{ width: 40, textAlign: "center" }}>
                          <input
                            type="checkbox"
                            name="checklist"
                            value={p.profileId}
                            checked={!!p.checked}
                            onChange={() => toggleProfileChecked(p.key)}
                          />
                        </Box>

                        {/* Sl No */}
                        <Box sx={{ width: 60, textAlign: "left", pl: 1 }}>
                          <Typography variant="body2">{idx + 1}</Typography>
                        </Box>

                        {/* Share-to */}
                        <Box sx={{ width: 200 }}>
                          <Typography variant="body2" noWrap>{p.profileName}</Typography>
                        </Box>

                        {/* Type */}
                        <Box sx={{ width: 120 }}>
                          <Typography variant="body2">{p.profileCode}</Typography>
                        </Box>

                        {/* Access Facilities (multi-select) */}
                        <Box sx={{ width: 300 }}>
                          <FormControl fullWidth size="small">
                            <Select
                              multiple
                              value={p.actions}
                              onChange={(e) => {
                                const vals = Array.isArray(e.target.value) ? e.target.value.map(String) : [String(e.target.value)];
                                setProfileActions(p.key, vals);
                              }}
                              renderValue={(selected) => {
                                const names = (shareEntityData.allActions || [])
                                  .filter(a => (selected || []).includes(String(a.actionId)))
                                  .map(a => a.actionName);
                                return names.join(", ");
                              }}
                            >
                              {(shareEntityData.allActions || []).map((act) => (
                                <MenuItem key={String(act.actionId)} value={String(act.actionId)}>
                                  <input type="checkbox" checked={(p.actions || []).includes(String(act.actionId))} readOnly />
                                  <Box sx={{ ml: 1 }}>{act.actionName}</Box>
                                </MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                        </Box>

                        {/* Remove */}
                        <Box sx={{ width: 48, textAlign: "center" }}>
                          <IconButton size="small" onClick={() => {
                            setShareEntityData(prev => ({ ...prev, profiles: prev.profiles.filter(r => r.key !== p.key) }));
                          }}>
                            <CloseIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      </Box>
                    ))
                  )}
                </Box>


                {/* Bottom actions */}
                <Box display="flex" justifyContent="flex-end" gap={2} mt={2}>
                  <Button variant="contained" onClick={shareFileOrFolder}>Share</Button>
                  <Button color="error" variant="contained" onClick={closeShareModal}>Close</Button>
                </Box>
              </Box>
            )}
            </Box>
          </DialogContent>
        </Dialog>


        <ReusableDialog open={confirmOpen}
          title={confirmTitle}
          description={confirmDescription}
          onClose={() => {
            setConfirmOpen(false);
            pendingSharePayloadRef.current = null;
          }}
          onConfirm={doShareAfterConfirm}
        />


        {/* status feedback */}
        <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
          <Alert severity={snackbar.severity} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>{snackbar.message}</Alert>
        </Snackbar>
      </Box>
    </Box>
    </>
  );
};

export default FolderFileList;
