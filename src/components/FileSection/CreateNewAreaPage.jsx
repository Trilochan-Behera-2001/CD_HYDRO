import React, { useEffect, useState } from "react";
import {
  Box,
  Grid,
  Typography,
  TextField,
  Button,
  MenuItem,
  Select,
  InputLabel,
  FormControl,
  Paper,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
} from "@mui/material";


import { Accordion } from "react-bootstrap";
import { FaPlus, FaMinus, FaEdit, FaLock, FaLockOpen, } from "react-icons/fa";

import api from "../../Api/Api";
import { encryptPayload } from "../../utils/encrypt";
import ReusableDataTable from "../../components/common/ReusableDataTable";
import ActionButtons from "../Common/ActionButtons";
import { toast } from "react-toastify";
import useAuthStore from "../../store/Store";
 

const AREA_TYPE_OPTIONS = [
  { label: "Project Area", value: "PROJECT" },
  { label: "General Area", value: "GENERAL" },
];

const CreateNewAreaPage = () => {
  const [verticalList, setVerticalList] = useState([]);
  const [areaList, setAreaList] = useState([]);
  const [editId, setEditId] = useState(null);

  const [form, setForm] = useState({
    verticalId: "",
    areaType: "",
    areaName: "",
    justification: "",
  });

   const token = useAuthStore.getState().token;

  const [confirmEdit, setConfirmEdit] = useState(false);
  const [rowToEdit, setRowToEdit] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const [activeKey, setActiveKey] = useState("1");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isTableOpen, setIsTableOpen] = useState(true);

  // ------------------ LOAD VERTICALS + AREA LIST ------------------
  const fetchVerticalData = async () => {
    try {
      const res = await api.get("/area-vertical/list");

      setVerticalList(res.data?.vertical || []);
      setAreaList(res.data?.mapList || []);
    } catch (e) {
      toast.error("Failed to load data");
    }
  };

  useEffect(() => {
    fetchVerticalData();
  }, []);

  // ------------------ FORM HANDLERS ------------------
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const resetForm = () => {
    setForm({
      verticalId: "",
      areaType: "",
      areaName: "",
      justification: "",
    });
    setEditId(null);
  };

  // ------------------ SAVE / UPDATE ------------------
  const handleSubmit = async () => {
    if (!form.verticalId || !form.areaType || !form.areaName || !form.justification) {
      toast.error("All fields are required");
      return;
    }

    try {
      setIsLoading(true);

      const payload = {
        verticalId: form.verticalId,
        verticalAreaId: editId || null,
        areaType: form.areaType,
        areaName: form.areaName,
        justification: form.justification,
      };

      const cipherText = encryptPayload(payload);

      const res = await api.post("/save-area-vertical", cipherText, {
        headers: { "Content-Type": "text/plain" },
        transformRequest: [(d) => d],
      });

      if (res.data?.status) {
        toast.success("Area saved successfully");
        fetchVerticalData();
        resetForm();
        // after save: open table section
        setActiveKey("1");
        setIsFormOpen(false);
      } else {
        toast.error(res.data?.message || "Failed to save");
      }
    } catch (e) {
      toast.error("Save failed");
    } finally {
      setIsLoading(false);
    }
  };

  // ------------------ OPEN EDIT CONFIRM ------------------
  const openEditModal = (row) => {
    setRowToEdit(row);
    setConfirmEdit(true);
  };

  // ------------------ EDIT API ------------------
  const openEdit = async () => {
    try {
      setConfirmEdit(false);
      setIsLoading(true);

      const cipher = encryptPayload(rowToEdit.verticalAreaId);

      const res = await api.get("/edit/area-vertical", {
        params: { cipherText: cipher },
      });

      if (res.data?.status) {
        const data = res.data.data;

        setForm({
          verticalId: data.verticalId,
          areaType: data.areaType,
          areaName: data.areaName,
          justification: data.justification,
        });

        setEditId(data.verticalAreaId);
        toast.success("Loaded for edit");

        // open form accordion for editing
        setActiveKey("0");
        setIsFormOpen(true);
      } else {
        toast.error(res.data?.message);
      }
    } catch (e) {
      toast.error("Failed to load edit data");
    } finally {
      setIsLoading(false);
    }
  };

  // ------------------ STATUS TOGGLE ------------------
 const toggleStatus = async (verticalAreaId) => {
  try {
    const cipher = encryptPayload(verticalAreaId.toString());

    const res = await api.post(
      "/area-mapping/toggle-status",
      {},
      {
        params: { cipher }, 
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    if (res.data?.status) {
      toast.success(res.data.message);
      fetchVerticalData();
    } else {
      toast.error(res.data?.message || "Status not updated");
    }
  } catch (e) {
    console.error("toggleStatus error:", e);
    toast.error("Status update failed");
  }
};


  // ------------------ TABLE COLUMNS ------------------
  const columns = [
    {
      name: "Sl No",
      selector: (row, index) => index + 1,
      width: "80px",
      center: true,
    },
    {
      name: "Vertical",
      selector: (row) => row.vertical?.verticalName || "-",
      width: "250px",
    },
    {
      name: "Area Type",
      selector: (row) => row.areaType,
      width: "250px",
    },
    {
      name: "Area Name",
      selector: (row) => row.areaName,
      width: "250px",
    },
    {
      name: "Justification",
      selector: (row) => row.justification,
      wrap: true,
      width: "250px",
    },
    {
      name: "Action",
      cell: (row) => (
        <div>
          <Button
            variant="contained"
            color={row.isActive ? "error" : "success"}
            size="small"
            sx={{ minWidth: "auto" }}
            onClick={() => toggleStatus(row.verticalAreaId)}
            title={row.isActive ? "Inactivate" : "Activate"}
          >
            {row.isActive ? <FaLock /> : <FaLockOpen />}
          </Button>

          <Button
            variant="contained"
            color="primary"
            size="small"
            sx={{ minWidth: "auto" }}
            onClick={() => openEditModal(row)}
            className="ms-2"
            title="Edit"
          >
            <FaEdit />
          </Button>
        </div>
      ),
     // width: "150px",
      center: true,
    },
  ];

  

  return (
    <>
      <Box sx={{ width: "100%", mx: "auto", mt: 4, p: 2 }}>
        <Accordion activeKey={activeKey} onSelect={(key) => setActiveKey(key)}>
          {/* Form Accordion */}
          <Accordion.Item eventKey="0">
            <Accordion.Header
              onClick={() => setIsFormOpen((prev) => !prev)}
              className="custbg"
            >
              <div
                className="mstaccodion d-flex"
                style={{ justifyContent: "space-between", width: "100%" }}
              >
                <span className="accordion-title">
                  {editId ? "Edit Area" : "Create New Area"}
                </span>
                <span className="accordion-icon ms-auto">
                  {isFormOpen ? <FaMinus /> : <FaPlus />}
                </span>
              </div>
            </Accordion.Header>

            <Accordion.Body>
              <Paper sx={{ p: 3, borderRadius: 2 }} elevation={3}>
                {/* <Typography variant="h6" fontWeight={600} mb={1}>
                  {editId ? "Update Area" : "New Area Request"}
                </Typography> */}

                <Typography variant="body2" color="text.secondary" mb={3}>
                  Submit a request to create a new Work Area. 
                  Your request will be reviewed by admin before being added to the system.
                </Typography>

                <Grid container spacing={3}>
                  {/* Vertical */}
                  <Grid item xs={12} md={3}>
                    <FormControl fullWidth>
                      <InputLabel>Vertical *</InputLabel>
                      <Select
                        name="verticalId"
                        value={form.verticalId}
                        onChange={handleChange}
                      >
                        <MenuItem value="">
                          <em>-- Select Vertical --</em>
                        </MenuItem>
                        {verticalList.map((v) => (
                          <MenuItem key={v.verticalId} value={v.verticalId}>
                            {v.verticalName}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>

                  {/* Area Type */}
                  <Grid item xs={12} md={3}>
                    <FormControl fullWidth>
                      <InputLabel>Area Type *</InputLabel>
                      <Select
                        name="areaType"
                        value={form.areaType}
                        onChange={handleChange}
                      >
                        <MenuItem value="">
                          <em>-- Select Area Type --</em>
                        </MenuItem>
                        {AREA_TYPE_OPTIONS.map((i) => (
                          <MenuItem key={i.value} value={i.value}>
                            {i.label}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>

                  {/* Area Name */}
                  <Grid item xs={12} md={3}>
                    <TextField
                      name="areaName"
                      label="Area Name *"
                      fullWidth
                      value={form.areaName}
                      onChange={handleChange}
                    />
                  </Grid>

                  {/* Justification */}
                  <Grid item xs={12} md={6}>
                    <TextField
                      name="justification"
                      label="Justification *"
                      multiline
                      rows={4}
                      fullWidth
                      value={form.justification}
                      onChange={handleChange}
                    />
                  </Grid>
                </Grid>

                <Typography variant="body2" color="text.secondary" mb={3} mt={3}>
                  Note: Only request a new area if it has been officially approved. <br/>
                  Requests will be reviewed by admin before being added to the system.
                </Typography>

                <Box
                  sx={{ display: "flex", justifyContent: "flex-end", gap: 2, mt: 4 }}
                >
                  <Button variant="contained" color="error" onClick={resetForm}>
                    Cancel
                  </Button>
                  <Button
                    variant="contained"
                    onClick={handleSubmit}
                    disabled={isLoading}
                  >
                    {editId ? "Update" : "Save"}
                  </Button>
                </Box>
              </Paper>
            </Accordion.Body>
          </Accordion.Item>

          {/* Table Accordion */}
          <Accordion.Item eventKey="1" className="mt-3">
            <Accordion.Header
              onClick={() => setIsTableOpen((prev) => !prev)}
              className="custbg"
            >
              <div
                className="mstaccodion d-flex"
                style={{ justifyContent: "space-between", width: "100%" }}
              >
                <span className="accordion-title">Area List</span>
                <span className="accordion-icon ms-auto">
                  {isTableOpen ? <FaMinus /> : <FaPlus />}
                </span>
              </div>
            </Accordion.Header>

            <Accordion.Body>
              <Paper sx={{ mt: 0, p: 2 }}>
                
                <ReusableDataTable data={areaList} columns={columns} />
              </Paper>
            </Accordion.Body>
          </Accordion.Item>
        </Accordion>
      </Box>

      {/* Inline MUI Confirm Dialog (replaces missing ReusableDialog) */}
      <Dialog
        open={confirmEdit}
        onClose={() => setConfirmEdit(false)}
        aria-labelledby="confirm-edit-title"
      >
        <DialogTitle id="confirm-edit-title">Confirm Edit</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Do you want to edit this area?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmEdit(false)} color="inherit">
            Cancel
          </Button>
          <Button
            onClick={() => {
              openEdit();
            }}
            autoFocus
          >
            Yes, Edit
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default CreateNewAreaPage;
