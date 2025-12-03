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
} from "@mui/material";

import api from "../../Api/Api";
import { encryptPayload } from "../../utils/encrypt";
import ReusableDialog from "../../components/common/ReusableDialog";
import ReusableDataTable from "../../components/common/ReusableDataTable";
import ActionButtons from "../Common/ActionButtons";
import { toast } from "react-toastify";

const CreateNewAreaPage = () => {
  const [verticalList, setVerticalList] = useState([]);
  const [areaList, setAreaList] = useState([]);
  const [editId, setEditId] = useState(null);
  const [confirmEdit, setConfirmEdit] = useState(false);
  const [rowToEdit, setRowToEdit] = useState(null);

  const [form, setForm] = useState({
    verticalId: "",
    areaType: "",
    areaName: "",
    justification: "",
  });

  const AREA_TYPE_OPTIONS = [
    { label: "Project Area", value: "PROJECT" },
    { label: "General Area", value: "GENERAL" },
  ];

  // ---------------- FETCH VERTICAL DROPDOWN ----------------
  const fetchVerticals = async () => {
    try {
      const res = await api.get("/api/area-vertical/list");
      setVerticalList(res.data?.data || []);
    } catch (e) {
      toast.error("Failed to load vertical list");
    }
  };

  // ---------------- FETCH AREA TABLE ----------------
  const fetchAreaTable = async () => {
    try {
      const res = await api.get("/api/area-mapping/list");
      setAreaList(res.data?.data || []);
    } catch (e) {
      toast.error("Failed to load area list");
    }
  };

  useEffect(() => {
    fetchVerticals();
    fetchAreaTable();
  }, []);

  // ---------------- FORM ----------------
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

  // ---------------- SUBMIT ----------------
  const handleSubmit = async () => {
    if (!form.verticalId || !form.areaType || !form.areaName || !form.justification) {
      toast.error("All fields are required");
      return;
    }

    try {
      const payload = {
        verticalId: Number(form.verticalId),
        mappingId: editId || null,
        areaType: form.areaType,
        areaName: form.areaName,
        justification: form.justification,
      };

      const cipherText = encryptPayload(JSON.stringify(payload));

      const res = await api.post("/api/save-area-vertical", cipherText, {
        headers: { "Content-Type": "text/plain" },
      });

      if (res.data?.status) {
        toast.success(res.data.message || "Saved successfully");
        fetchAreaTable();
        resetForm();
      } else {
        toast.error(res.data?.message || "Failed to save");
      }
    } catch (e) {
      toast.error("Something went wrong");
    }
  };

  // ---------------- EDIT ----------------
  const openEditModal = (row) => {
    setRowToEdit(row);
    setConfirmEdit(true);
  };

  const handleEdit = () => {
    setConfirmEdit(false);

    setEditId(rowToEdit.mappingId);

    setForm({
      verticalId: rowToEdit.verticalId,
      areaType: rowToEdit.areaType,
      areaName: rowToEdit.areaName,
      justification: rowToEdit.justification,
    });
  };

  // ---------------- STATUS ----------------
  const toggleStatus = async (mappingId) => {
    try {
      const cipher = encryptPayload(mappingId.toString());

      const res = await api.post("/api/area-mapping/toggle-status", cipher, {
        headers: { "Content-Type": "text/plain" },
      });

      if (res.data?.status) {
        toast.success(res.data.message);
        fetchAreaTable();
      } else {
        toast.error(res.data.message);
      }
    } catch (e) {
      toast.error("Error updating status");
    }
  };

  // ---------------- TABLE COLUMNS ----------------
  const columns = [
    {
      name: "Sl No",
      selector: (row, index) => index + 1,
      width: "80px",
      center: true,
    },
    {
      name: "Vertical",
      selector: (row) => row.verticalName,
      width: "180px",
    },
    {
      name: "Area Type",
      selector: (row) => row.areaType,
      width: "160px",
    },
    {
      name: "Area Name",
      selector: (row) => row.areaName,
      width: "200px",
    },
    {
      name: "Justification",
      selector: (row) => row.justification,
      wrap: true,
      width: "260px",
    },
    {
      name: "Actions",
      cell: (row) => (
        <ActionButtons
          row={row}
          onEdit={() => openEditModal(row)}
          onToggleStatus={() => toggleStatus(row.mappingId)}
        />
      ),
      center: true,
      width: "150px",
    },
  ];

  // ---------------- UI ----------------
  return (
    <>
      <Box sx={{ width: "100%", mx: "auto", mt: 4, p: 2 }}>
        <Paper sx={{ p: 4, borderRadius: 2 }} elevation={3}>
          <Typography variant="h5" fontWeight={600} mb={1}>
            Create New Area
          </Typography>

          <Typography variant="body2" color="text.secondary" mb={3}>
            Add a new area mapped to a vertical.
          </Typography>

          {/* FORM */}
          <Grid container spacing={3}>

            {/* Vertical */}
            <Grid item xs={12} md={3}>
              <FormControl fullWidth>
                <InputLabel>Vertical *</InputLabel>
                <Select
                  name="verticalId"
                  value={form.verticalId}
                  onChange={handleChange}
                  label="Vertical *"
                >
                  <MenuItem value="">
                    <em>-- Select Vertical --</em>
                  </MenuItem>
                  {verticalList.map((v) => (
                    <MenuItem key={v.officeId} value={v.officeId}>
                      {v.officeName}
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
                  label="Area Type *"
                >
                  <MenuItem value="">
                    <em>-- Select Area Type --</em>
                  </MenuItem>
                  {AREA_TYPE_OPTIONS.map((item) => (
                    <MenuItem key={item.value} value={item.value}>
                      {item.label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* Area Name */}
            <Grid item xs={12} md={3}>
              <TextField
                label="Area Name *"
                name="areaName"
                fullWidth
                value={form.areaName}
                onChange={handleChange}
              />
            </Grid>

            {/* Justification */}
            <Grid item xs={12} md={6}>
              <TextField
                label="Justification *"
                name="justification"
                fullWidth
                multiline
                rows={3}
                value={form.justification}
                onChange={handleChange}
              />
            </Grid>
          </Grid>

          {/* BUTTONS */}
          <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 2, mt: 4 }}>
            <Button variant="outlined" color="error" onClick={resetForm}>
              Cancel
            </Button>
            <Button variant="contained" onClick={handleSubmit}>
              {editId ? "Update" : "Submit"}
            </Button>
          </Box>
        </Paper>

        {/* TABLE SECTION */}
        <Paper sx={{ mt: 4, p: 3 }}>
          <Typography variant="h6" fontWeight={600} mb={2}>
            Area List
          </Typography>

          <ReusableDataTable data={areaList} columns={columns} />
        </Paper>
      </Box>

      {/* EDIT CONFIRMATION */}
      <ReusableDialog
        open={confirmEdit}
        title="Confirm Edit"
        description="Do you want to edit this area?"
        onClose={() => setConfirmEdit(false)}
        onConfirm={handleEdit}
      />
    </>
  );
};

export default CreateNewAreaPage;
