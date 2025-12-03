import React, { useState, useEffect, useCallback } from "react";
import { Accordion } from "react-bootstrap";
import {
  FaPlus,
  FaMinus,
  FaEdit,
  FaLock,
  FaLockOpen,
} from "react-icons/fa";
import {
  TextField,
  Button,
  FormControl,
  Autocomplete,
  Typography,
} from "@mui/material";
import { toast } from "react-toastify";
import api from "../../Api/Api";
import { encryptPayload } from "../../utils/encrypt";
import useAuthStore from "../../store/Store";
import DataTable from "react-data-table-component";

import "react-toastify/dist/ReactToastify.css";

const API_LIST_MASTER = "/request-master/list";
const API_LIST_AREAS = "/request-master"; 
const API_SAVE_MASTER = "/save-request-master";
const API_UPDATE_STATUS = "/update-request-status";

const customStyles = {
  table: { style: { border: "1px solid #e0e0e0", borderRadius: "8px", overflow: "hidden", boxShadow: "0 4px 8px rgba(0,0,0,0.1)", backgroundColor: "#ffffff", marginBottom: "1rem" } },
  headRow: { style: { backgroundColor: "#207785", color: "#ffffff", fontSize: "14px", fontWeight: "600", letterSpacing: "0.5px", minHeight: "52px", borderBottom: "2px solid #1a5f6a" } },
  headCells: { style: { padding: "16px", "&:not(:last-of-type)": { borderRight: "1px solid rgba(255,255,255,0.1)" } } },
  rows: { style: { fontSize: "13px", fontWeight: "400", color: "#333333", backgroundColor: "#ffffff", minHeight: "48px", "&:not(:last-of-type)": { borderBottom: "1px solid #e0e0e0" }, "&:hover": { backgroundColor: "#f5f9fa", cursor: "pointer", transition: "all 0.2s ease" } }, stripedStyle: { backgroundColor: "#f8f9fa" } },
  cells: { style: { padding: "12px 16px", "&:not(:last-of-type)": { borderRight: "1px solid #e0e0e0" } } },
  pagination: { style: { borderTop: "1px solid #e0e0e0", backgroundColor: "#f8f9fa", color: "#333333", fontSize: "13px", fontWeight: "500", padding: "8px 16px" }, pageButtonsStyle: { borderRadius: "4px", height: "32px", minWidth: "32px", padding: "0 6px", margin: "0 4px", cursor: "pointer", transition: "all 0.2s ease", backgroundColor: "#207785", color: "#ffffff" } },
  noData: { style: { padding: "24px", color: "#666666" } },
};

const RequestNewMaster = () => {
  const [activeKey, setActiveKey] = useState("1");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isTableOpen, setIsTableOpen] = useState(true);

  // form state: select areaId (from areaList), masterName, justification
  const [form, setForm] = useState({
    areaId: "",
    masterName: "",
    justification: "",
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [masterData, setMasterData] = useState([]); // rows shown in table
  const [areaList, setAreaList] = useState([]); // options for Autocomplete
  const [requestMasterId, setEditingId] = useState(null); // null => new insert, otherwise edit
  const [totalRows, setTotalRows] = useState(0);

  const token = useAuthStore.getState().token;

  // ---------- Utility: input validation ----------
  const isValidInput = (value) => {
    if (value == null) return true; // allow empties for controlled inputs
    const regex = /^[a-zA-Z0-9.,/\-&() ]*$/;
    return regex.test(value);
  };

  // ---------- Fetch area list (for the Autocomplete) ----------
  const fetchAreaList = useCallback(async () => {
    try {
      const { data } = await api.get(API_LIST_AREAS, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      const list = data?.data.areaList || [];
      setAreaList(list);
    } catch (err) {
      console.error("Error fetching area list:", err);
    }
  }, [token]);

  // ---------- Fetch master table data ----------
  const fetchMasterData = useCallback(async () => {
    try {
      const { data } = await api.get(API_LIST_AREAS, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const rows = data?.data.requestAreaMap || [];
      setMasterData(rows.data);
      setTotalRows(rows.length);
    } catch (err) {
      console.error("Error fetching master data:", err);
    }
  }, [token]);

  // load lists on mount
  useEffect(() => {
    fetchAreaList();
    fetchMasterData();
  }, [fetchAreaList,]);

  // ---------- Input change handler ----------
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    // validate before updating state
    if (isValidInput(value)) {
      setForm((prev) => ({ ...prev, [name]: value }));
    } else {
      // optionally show immediate warning; commented out to avoid noisy UX
      // toast.warning("Only alphanumeric characters and .,/- & () are allowed");
    }
  };

  // ---------- Reset form ----------
  const handleReset = () => {
    setForm({ areaId: "", masterName: "", justification: "" });
    setEditingId(null);
  };

  // ---------- Submit (create or update) ----------
  const handleSubmit = async (e) => {
    e.preventDefault();
    // basic validation
    if (!form.areaId || !form.masterName?.trim() || !form.justification?.trim()) {
      toast.warning("Please fill in all required fields.");
      return;
    }
    if (!isValidInput(form.masterName) || !isValidInput(form.justification)) {
      toast.error("Invalid characters detected. Only alphanumeric and .,/- & () are allowed");
      return;
    }

    setIsSubmitting(true);
    try {
      // build payload. backend fields may differ; change as needed.
      const payloadObj = {
        areaId: form.areaId,
        masterName: form.masterName.trim(),
        justification: form.justification.trim(),
        ...(requestMasterId && { requestMasterId: requestMasterId }), // include id when editing
      };
      const encrypted = encryptPayload(payloadObj);

      const { data } = await api.post(
        API_SAVE_MASTER,
        { dataObject: encrypted },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      console.log(data);
      
      if (data?.outcome !== true) {
        toast.error(data?.message || "Failed to save.");
      } else {
        toast.success(data.message || "Saved successfully.");
        // refresh table & area list (if needed)
        await fetchMasterData();
        handleReset();
        setActiveKey("1"); // open table
      }
    } catch (err) {
      console.error("Error saving master request:", err);
      toast.error("Failed to save data.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // ---------- Toggle active/inactive status ----------
  // row is expected to contain an identifier (e.g., masterId) and isActive boolean
  const handleStatusToggle = async (row) => {
    // determine new status
    const newStatus = !row.isActive;
    try {
      const payloadObj = {
        requestMasterId: row.requestMasterId,
        isActive: newStatus,
      };
      const encrypted = encryptPayload(payloadObj);

      const { data } = await api.post(
        API_UPDATE_STATUS,
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
          params: { dataObject: encrypted },
        }
      );

      if (data?.outcome !== true) {
        toast.error(data?.message || "Failed to update status.");
      } else {
        toast.success(data.message || "Status updated.");
        await fetchMasterData();
        // setMasterData((prev) =>
        //   prev.map((item) =>
        //     (item.masterId ?? item.id ?? item.docRoomId) === (payloadObj.masterId)
        //       ? { ...item, isActive: newStatus }
        //       : item
        //   )
        // );
      }
    } catch (err) {
      console.error("Error toggling status:", err);
      toast.error("Failed to change status.");
    }
  };

  // ---------- Edit row: populate form and open form accordion ----------
  const handleEdit = (row) => {
    // map id and fields depending on backend shape
    const id = row.requestMasterId ;
    const areaId = row.verticalAreaMapId.verticalAreaId;
    const masterName = row.masterName;
    const justification = row.justification;

    setEditingId(id);
    setForm({
      areaId: areaId || "",
      masterName: masterName || "",
      justification: justification || "",
    });

    // open form accordion
    setActiveKey("0");
    setIsFormOpen(true);
  };

  // ---------- Columns for DataTable ----------
  const columns = [
    {
      name: "Sl No.",
      selector: (row, index) => index + 1,
      sortable: false,
      width: "80px",
    },
    {
      name: "Area Name",
      selector: (row) => row.verticalAreaMapId.areaName,
      sortable: true,
      width: "350px",
    },
    {
      name: "Master Name",
      selector: (row) => row.masterName,
      sortable: true,
      width: "350px",
    },
    {
      name: "Justification",
      selector: (row) => row.justification ,
      sortable: true,
      width: "450px",
    },
    {
      name: "Actions",
      cell: (row) => (
        <div>
          <Button
            variant="contained"
            color={row.isActive ? "error" : "success"}
            size="small"
            sx={{ minWidth: "auto" }}
            onClick={() => handleStatusToggle(row)}
            title={row.isActive ? "Inactivate" : "Activate"}
          >
            {row.isActive ? <FaLock /> : <FaLockOpen />}
          </Button>

          <Button
            variant="contained"
            color="primary"
            size="small"
            sx={{ minWidth: "auto" }}
            onClick={() => handleEdit(row)}
            className="ms-2"
            title="Edit"
          >
            <FaEdit />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="room-section-container">
      <Accordion activeKey={activeKey} onSelect={(key) => setActiveKey(key)}>
        {/* Form Accordion */}
        <Accordion.Item eventKey="0">
          <Accordion.Header
            onClick={() => setIsFormOpen((prev) => !prev)}
            className="custbg"
          >
            <div className="mstaccodion d-flex" style={{ justifyContent: "space-between", width: "100%" }}>
              <span className="accordion-title">
                {requestMasterId ? "Edit New Request Master" : "Add New Request Master"}
              </span>
              <span className="accordion-icon ms-auto">
                {isFormOpen ? <FaMinus /> : <FaPlus />}
              </span>
            </div>
          </Accordion.Header>

          <Accordion.Body>
            <Typography variant="body2" color="text.secondary" mb={3} mt={3}>
                  Submit a request to create a new project location/master tag.<br/>
                Only submit if the site has been officially identified and approved. <br/>
                Requests will be reviewed by admin before being added to the system.
                </Typography>
            
            <form className="row" onSubmit={handleSubmit}>
              {/* Area select */}
              <div className="form-group col-md-4">
                <FormControl fullWidth>
                    <Autocomplete
                        options={areaList || []}

                        getOptionLabel={(option) => {
                        if (!option) return "";
                        return ( option.areaName).toString();
                        }}

                        renderInput={(params) => (
                        <TextField
                            {...params}
                            label={<span>Select Area <span style={{ color: "red" }}>*</span></span>}
                            variant="outlined"
                            size="small"
                        />
                        )}

                        value={
                        (areaList || []).find((a) => {
                            const optId =
                            a.verticalAreaId
                            return optId != null && String(optId) === String(form.areaId);
                        }) || null
                        }

                        onChange={(_, newValue) => {
                        if (!newValue) {
                            setForm((prev) => ({ ...prev, areaId: "" }));
                            return;
                        }

                        setForm((prev) => ({ ...prev, areaId: newValue.verticalAreaId }));
                        }}

                        isOptionEqualToValue={(option, value) => {
                        const optId = option.verticalAreaId;

                        const valId = value?.verticalAreaId;

                        return (
                            optId != null &&
                            valId != null &&
                            String(optId) === String(valId)
                        );
                        }}

                        filterOptions={(options, params) => {
                        const input = (params.inputValue || "").toLowerCase();
                        return options.filter((option) => {
                            const label = option.areaName
                            return label.includes(input);
                        });
                        }}

                        size="small"
                    />
                    </FormControl>


              </div>

              {/* Master Name */}
              <div className="form-group col-md-4">
                <TextField
                  label={<span>Master Name <span style={{ color: "red" }}>*</span></span>}
                  variant="outlined"
                  fullWidth
                  id="masterName"
                  name="masterName"
                  size="small"
                  value={form.masterName}
                  onChange={handleInputChange}
                  placeholder="Enter Master Name"
                 // helperText="Only alphanumeric characters and .,/- & () are allowed"
                  inputProps={{ maxLength: 50 }}
                />
              </div>

              {/* Justification */}
              <div className="form-group col-md-4">
                <TextField
                  label={<span>Justification <span style={{ color: "red" }}>*</span></span>}
                  variant="outlined"
                  fullWidth
                  multiline
                  size="small"
                  minRows={3}
                  maxRows={6}
                  id="justification"
                  name="justification"
                  value={form.justification}
                  onChange={handleInputChange}
                  placeholder="Enter Justification"
                  //helperText="Only alphanumeric characters and .,/- & () are allowed"
                  inputProps={{ maxLength: 500 }}
                />
              </div>

              <Typography variant="body2" color="text.secondary" mb={3} mt={3}>
                  Note: Only request a new master if the site/project has been officially identified and approved.<br/> 
                            Requests will be reviewed by admin before being added to the system.
              </Typography>
                
                
              <div className="col-md-12 text-center mt-3">
                <Button
                  onClick={handleSubmit}
                  type="button"
                  variant="contained"
                  color="primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Saving..." : requestMasterId ? "Update" : "Save"}
                </Button>

                <Button
                  variant="contained"
                  type="button"
                  color="error"
                  className="ms-2"
                  onClick={handleReset}
                >
                  Reset
                </Button>
              </div>
            </form>
          </Accordion.Body>
        </Accordion.Item>

        {/* Table Accordion */}
        <Accordion.Item eventKey="1" className="mt-3">
          <Accordion.Header onClick={() => setIsTableOpen((prev) => !prev)} className="custbg">
            <div className="mstaccodion d-flex" style={{ justifyContent: "space-between", width: "100%" }}>
              <span className="accordion-title">View Request Masters</span>
              <span className="accordion-icon">{isTableOpen ? <FaPlus /> : <FaMinus />}</span>
            </div>
          </Accordion.Header>

          <Accordion.Body>
            <DataTable
              columns={columns}
              data={masterData}
              customStyles={customStyles}
              pagination
              paginationServer={false}
              paginationTotalRows={totalRows}
              paginationPerPage={10}
              paginationRowsPerPageOptions={[10, 20, 30, 50]}
              responsive
              highlightOnHover
              pointerOnHover
              className="custom-data-table table table-bordered"
            />
          </Accordion.Body>
        </Accordion.Item>
      </Accordion>
    </div>
  );
};

export default RequestNewMaster;
