import React, { useState, useEffect } from "react";
import DataTable from "react-data-table-component";
import { Button, TextField } from "@mui/material";
import { FaEdit, FaHistory } from "react-icons/fa";
import { LuFileOutput } from "react-icons/lu";
import useAuthStore from "../../store/Store";
import api from "../../Api/Api";
import MainFile from "../FileSection/MainFile.jsx";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  Modal,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableRow,
  TableHead,
} from "@mui/material";
import { encryptPayload } from "../../utils/encrypt.js";
import { FaEye } from "react-icons/fa6";
import { PageLoader } from "../pageload/PageLoader.jsx";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";

const customStyles = {
  table: {
    style: {
      border: "1px solid #e0e0e0",
      borderRadius: "8px",
      overflow: "hidden",
      boxShadow: "0 4px 8px rgba(0, 0, 0, 0.1)",
      backgroundColor: "#ffffff",
      marginBottom: "1rem",
    },
  },
  headRow: {
    style: {
      backgroundColor: "#207785",
      color: "#ffffff",
      fontSize: "14px",
      fontWeight: "600",

      letterSpacing: "0.5px",
      minHeight: "52px",
      borderBottom: "2px solid #1a5f6a",
    },
  },
  headCells: {
    style: {
      padding: "16px",
      "&:not(:last-of-type)": {
        borderRight: "1px solid rgba(255, 255, 255, 0.1)",
      },
    },
  },
  rows: {
    style: {
      fontSize: "13px",
      fontWeight: "400",
      color: "#333333",
      backgroundColor: "#ffffff",
      minHeight: "48px",
      "&:not(:last-of-type)": {
        borderBottom: "1px solid #e0e0e0",
      },
      "&:hover": {
        backgroundColor: "#f5f9fa",
        cursor: "pointer",
        transition: "all 0.2s ease",
      },
    },
    stripedStyle: {
      backgroundColor: "#f8f9fa",
    },
  },
  cells: {
    style: {
      padding: "12px 16px",
      "&:not(:last-of-type)": {
        borderRight: "1px solid #e0e0e0",
      },
    },
  },
  pagination: {
    style: {
      borderTop: "1px solid #e0e0e0",
      backgroundColor: "#f8f9fa",
      color: "#333333",
      fontSize: "13px",
      fontWeight: "500",
      padding: "8px 16px",
      "& .MuiButtonBase-root": {
        backgroundColor: "#207785",
        color: "#ffffff",
        "&:hover": {
          backgroundColor: "#1a5f6a",
        },
      },
    },
    pageButtonsStyle: {
      borderRadius: "4px",
      height: "32px",
      minWidth: "32px",
      padding: "0 6px",
      margin: "0 4px",
      cursor: "pointer",
      transition: "all 0.2s ease",
      backgroundColor: "#207785",
      color: "#ffffff",
      "&:hover:not(:disabled)": {
        backgroundColor: "#1a5f6a",
        color: "#ffffff",
      },
      "&:disabled": {
        opacity: 0.5,
        cursor: "not-allowed",
      },
    },
  },
  noData: {
    style: {
      padding: "24px",
      color: "#666666",
    },
  },
};

const CompleteList = ({ onSwitchTab }) => {
  const [completeListData, setCompleteListData] = useState([]);
  const [loading, setLoading] = useState(false);

  const [fileDetails, setFileDetails] = useState(null);
  const [fileDetailsModalVisible, setFileDetailsModalVisible] = useState(false);

  const [rowSize, setRowSize] = useState(10);
  const [pageNo, setPageNo] = useState(1);

  const [historyModalVisible, setHistoryModalVisible] = useState(false);
  const [historyData, setHistoryData] = useState([]);
  const [filterText, setFilterText] = useState("");
  console.log("custodianEmpDeptMapId", completeListData);

  const Navigate = useNavigate();
  const filteredData = completeListData?.filter((item) => {
    return (
      item.fileNo?.toLowerCase().includes(filterText.toLowerCase()) ||
      item.fileName?.toLowerCase().includes(filterText.toLowerCase()) ||
      item.status?.toLowerCase().includes(filterText.toLowerCase()) ||
      item.sentOn?.toLowerCase().includes(filterText.toLowerCase())
    );
  });
  useEffect(() => {
    fetchData();
  }, [pageNo, rowSize]);
  const navigate = useNavigate();

  const handleFileDetailsClick = (file) => {
    setFileDetails(file);
    setFileDetailsModalVisible(true);
  };

  const handleHistoryClick = async (file) => {
    setLoading(true);

    const payload = { fileId: file.fileId };

    try {
      const token = useAuthStore.getState().token;

      const encryptedMessage = encryptPayload(payload);

      const response = await api.get("file/view-file-history", {
        headers: { Authorization: `Bearer ${token}` },

        params: {
          dataObject: encryptedMessage,
        },
      });

      console.log("History Data Response:", response.data);

      setHistoryData(response.data.data.fileHist || []);

      setHistoryModalVisible(true);
    } catch (error) {
      console.error("Error fetching history:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchFileDetails = async (file) => {
    setLoading(true);
    if (!file) return;
    const token = sessionStorage.getItem("token");
    try {
      setLoading(true);

      const payload1 = encryptPayload({
        tabPanelId: 1,
        fileId: file.fileId,
        fileReceiptId: file.fileReceiptId,
      });
      const payload2 = encryptPayload({ fileId: file.fileId });
      const payload3 = encryptPayload({
        fileId: file.fileId,
        lastFileSentDate: "",
      });

      const [response1, response2, response3, response4] = await Promise.all([
        api.post(
          "/file/basic-details",
          { dataObject: payload1 },
          { headers: { Authorization: `Bearer ${token}` } }
        ),
        api.post(
          "/file/get-draft-notesheet",
          { dataObject: payload2 },
          { headers: { Authorization: `Bearer ${token}` } }
        ),
        api.post(
          "/file/file-correspondences",
          { dataObject: payload3 },
          { headers: { Authorization: `Bearer ${token}` } }
        ),
        api.post(
          "/file/file-notesheets",
          { dataObject: payload3 },
          { headers: { Authorization: `Bearer ${token}` } }
        ),
      ]);

      const fileData = {
        fileDetails: response1.data,
        additionalDetails: response2.data,
        correspondence: response3.data,
        noteSheets: response4.data,
      };

      setFileDetails(fileData.fileDetails);

      Navigate("/main-file", {
        state: fileData,

        replace: true,
      });
    } catch (error) {
      console.error("Error fetching file details:", error);
    } finally {
      setLoading(false);
    }
  };
  const handleEditClick = (file) => {
    fetchFileDetails(file);
  };

  const handleVolumeFile = async (fileDetails) => {
    setLoading(true);
    const payload = { fileId: fileDetails.fileId };

    try {
      const token = useAuthStore.getState().token;
      const encryptedMessage = encryptPayload(payload); // Ensure it's properly awaited

      const response = await api.post(
        "file/create-volume-file",
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
          params: { dataObject: encryptedMessage },
        }
      );

      if (response?.data?.outcome === true) {
        toast.success(response.data.message);
      } else {
        toast.error(response?.data?.message || "An error occurred");
      }
    } catch (error) {
      console.error("Error fetching:", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePartFile = async (fileDetails) => {
    setLoading(true);
    const payload = { fileReceiptId: fileDetails.fileReceiptId };

    try {
      const token = useAuthStore.getState().token;
      const encryptedMessage = encryptPayload(payload); // Ensure it's properly awaited

      const response = await api.post(
        "file/create-part-file",
        {},
        {
          headers: { Authorization: `Bearer ${token}` },
          params: { dataObject: encryptedMessage },
        }
      );

      if (response?.data?.outcome === true) {
        toast.success(response.data.message);
      } else {
        toast.error(response?.data?.message || "An error occurred");
      }
    } catch (error) {
      console.error("Error fetching:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const payload = {
        pageNo: pageNo,
        rowSize: rowSize,
      };

      const encryptedMessage = encryptPayload(payload);
      const token = useAuthStore.getState().token;

      const response = await api.get("/file/complete-list", {
        headers: { Authorization: `Bearer ${token}` },
        params: { dataObject: encryptedMessage },
      });
console.log("API Response=", response.data.data);
      setCompleteListData(response.data.data.data || []);
    } catch (error) {
      console.error("Error fetching complete list data:", error);
    } finally {
      setLoading(false);
    }
  };
  const handleReopenFile = async (row) => {
    setLoading(true);
    try {
      const token = useAuthStore.getState().token;
      const payload = {
        fileId: row.fileId,
        fileReceiptId: row.fileReceiptId,
      };

      const encryptedMessage = encryptPayload(payload);

      const response = await api.post(
        "/file/reopen-file",
        { dataObject: encryptedMessage },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response?.data?.outcome === true) {
        onSwitchTab();
        toast.success(response.data.message || "File reopened successfully");
      } else {
        toast.error(response?.data?.message || "Failed to reopen file");
      }
    } catch (error) {
      console.error("Error reopening file:", error);
      toast.error(
        error.message || "An error occurred while reopening the file"
      );
    } finally {
      setLoading(false);
    }
  };
  const handleViewStatus = (file, tabPanelId) => {
    setLoading(true);
    console.log("Edit Clicked:view", file);

    if (!file) return;

    Navigate(
      "/main-file",
      { state: { file: file, tabPanelId: 3 } },
      { replace: true }
    );
  };

  const columns = [
    {
      name: "SL",
      selector: (row, index) => index + 1,
      sortable: true,
      width: "70px",
    },
    {
      name: "File Number",
      selector: (row) => row.fileNo, // This correctly selects fileNo
      cell: (row) => (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "start",
            gap: "8px",
          }}
        >
          <a href="#" onClick={() => handleFileDetailsClick(row)}>
            {row.fileNo}
          </a>
          <span className="bg-primary rounded text-white p-1">
            {row.priority}
          </span>
        </div>
      ),
      sortable: true,
      width: "400px",
    },
    {
      name: "File Name",
      selector: (row) => row.fileName,
      sortable: true,
      width: "300px",
    },
    {
      name: "From",
      selector: (row) => row.currentFileOwner,
      sortable: true,
    },
    // {
    //   name: "Completed On",
    //   selector: (row) => row.completedOn,
    //   sortable: true,
    // },
    {
      name: "Status",
      selector: (row) => row.status,
      sortable: true,
      width: "120px",
    },
    {
      name: "Action",
      style: { justifyContent: "center", gap: "8px" },
      width: "150px",
      cell: (row) => (
        <>
          <Button
            variant="contained"
            color="success"
            onClick={() => handleViewStatus(row)}
            title="View"
            sx={{
              minWidth: "auto",
              padding: "6px 10px",
              marginRight: "8px",
            }}
            size="small"
          >
            <FaEye />
          </Button>
          {row.custodianEmpDeptMapId === row.currUserEmpDeptMapId ? (
            <Button
              variant="contained"
              color="warning"
              onClick={() => handleReopenFile(row)}
              title="Re-open"
              sx={{
                minWidth: "auto",
                padding: "6px 10px",
                marginRight: "8px",
              }}
              size="small"
            >
              <LuFileOutput />
            </Button>
          ) : (
            ""
          )}

          {/* <Button variant="contained" color="error" size="small">
            Delete
          </Button> */}
          <Button
            variant="contained"
            color="secondary"
            size="small"
            title="History"
            sx={{
              minWidth: "auto",
              padding: "6px 10px",
              marginRight: "8px",
            }}
            onClick={() => handleHistoryClick(row)}
            disabled={loading}
          >
            <FaHistory />
          </Button>
        </>
      ),
    },
  ];
  // const handleEditClick = (file) => {
  //   setLoading(true);
  //   console.log("Edit Clicked:edit", file);

  //   if (!file) return;

  //   Navigate("/main-file", { state: { file: file,tabPanelId:1 } }, { replace: true });
  // };
  return (
    <div>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <div className="row mb-3">
        <div className="form-group col-md-9 m-0"></div>
          <div className="form-group col-md-3 m-auto">
            <TextField
              size="small"
              placeholder="Search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              style={{ width: "100%" }}
            />
          </div>
        </div>
      
      {loading && <PageLoader />}
      <DataTable
        columns={columns}
        data={filteredData || []}
        progressComponent={<PageLoader />}
        pagination
        highlightOnHover
        paginationServer
        customStyles={customStyles}
        paginationPerPage={rowSize}
        paginationDefaultPage={pageNo}
        onChangePage={(page) => setPageNo(page)}
        onChangeRowsPerPage={(newRowSize) => {
          setRowSize(newRowSize);
          setPageNo(1);
        }}
      />

      {/* {fileDetailsModalVisible && fileDetails && (
        <div
          className="modal d-block"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
        >
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">File Details</h5>
                <button
                  type="button"
                  className="close"
                  onClick={() => setFileDetailsModalVisible(false)}
                >
                  &times;
                </button>
              </div>
              <div className="modal-body">
                <table className="table">
                  <tbody>
                    <tr>
                      <th>File No</th>
                      <td>{fileDetails.fileNo}</td>
                    </tr>
                    <tr>
                      <th>File Name</th>
                      <td>{fileDetails.fileName}</td>
                    </tr>
                    <tr>
                      <th>From Employee</th>
                      <td>{fileDetails.fromEmployee}</td>
                    </tr>
                    <tr>
                      <th>Sent On</th>
                      <td>{fileDetails.sentOn}</td>
                    </tr>
                    <tr>
                      <th>Status</th>
                      <td>{fileDetails.status}</td>
                    </tr>
                    <tr>
                      <th>Priority</th>
                      <td>{fileDetails.priority}</td>
                    </tr>
                    <tr>
                      <th>File Module</th>
                      <td>{fileDetails.fileType}</td>
                    </tr>
                    <tr>
                      <th>Room</th>
                      <td>{fileDetails.roomNumber}</td>
                    </tr>
                    <tr>
                      <th>Rack</th>
                      <td>{fileDetails.rackNumber}</td>
                    </tr>
                    <tr>
                      <th>Cell</th>
                      <td>{fileDetails.cellNumber}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => handleVolumeFile(fileDetails)}
                >
                  Create New Voume
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => handlePartFile(fileDetails)}
                >
                  Create Part File
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setFileDetailsModalVisible(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )} */}
</LocalizationProvider>
      <Modal
        open={fileDetailsModalVisible}
        onClose={() => setFileDetailsModalVisible(false)}
      >
        <Dialog
          open={fileDetailsModalVisible}
          onClose={() => setFileDetailsModalVisible(false)}
          maxWidth="md"
          fullWidth
        >
          <DialogTitle>File Details</DialogTitle>
          <DialogContent>
            {fileDetails && (
              <Table>
                <TableBody>
                  {Object.entries({
                    "File No": fileDetails.fileNo,
                    "File Type": (
                      <span
                        style={{
                          backgroundColor: "#47A447",
                          color: "white",
                          padding: "5px",
                          borderRadius: "5px",
                        }}
                      >
                        {fileDetails.fileType}
                      </span>
                    ),

                    "File Name": fileDetails.fileName,
                    Subject: fileDetails.subject || "NA",
                    Title: fileDetails.title || "NA",
                    Activity: fileDetails.activity || "NA",
                    Custodian: fileDetails.custodian || "NA",

                    // "From Employee": fileDetails.fromEmployee,

                    // Status: fileDetails.status,

                    // Priority: fileDetails.priority,

                    // "File Module": fileDetails.fileType,

                    Room: fileDetails.roomNumber,

                    Rack: fileDetails.rackNumber,

                    Cell: fileDetails.cellNumber,
                    "Created By": fileDetails.createdBy || "NA",
                    "Created Date": fileDetails.sentOn,
                  }).map(([key, value]) => (
                    <TableRow key={key}>
                      <TableCell component="th" scope="row">
                        {key}
                      </TableCell>

                      <TableCell>{value}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DialogContent>
          <DialogActions>
            <Button
              variant="contained"
              color="success"
              onClick={() => handleVolumeFile(fileDetails)}
            >
              Create New Volume
            </Button>
            <Button
              variant="contained"
              color="success"
              onClick={() => handlePartFile(fileDetails)}
            >
              Create Part File
            </Button>
            <Button
              variant="contained"
              color="error"
              onClick={() => setFileDetailsModalVisible(false)}
            >
              Close
            </Button>
          </DialogActions>
        </Dialog>
      </Modal>
      <Modal
        open={historyModalVisible}
        onClose={() => setHistoryModalVisible(false)}
      >
        <Dialog
          open={historyModalVisible}
          onClose={() => setHistoryModalVisible(false)}
          maxWidth="lg"
          fullWidth
        >
          <DialogTitle>File History</DialogTitle>

          <DialogContent>
            <Table sx={{ borderCollapse: "collapse", width: "100%" }}>
              <TableHead>
                <TableRow>
                  <TableCell
                    sx={{
                      border: "1px solid #ccc",
                      backgroundColor: "#005F73",
                      fontWeight: "bold",
                      color: "#fff",
                    }}
                  >
                    Sl
                  </TableCell>
                  <TableCell
                    sx={{
                      border: "1px solid #ccc",
                      backgroundColor: "#005F73",
                      fontWeight: "bold",
                      color: "#fff",
                    }}
                  >
                    File Number
                  </TableCell>
                  <TableCell
                    sx={{
                      border: "1px solid #ccc",
                      backgroundColor: "#005F73",
                      fontWeight: "bold",
                      color: "#fff",
                    }}
                  >
                    Sender
                  </TableCell>
                  <TableCell
                    sx={{
                      border: "1px solid #ccc",
                      backgroundColor: "#005F73",
                      fontWeight: "bold",
                      color: "#fff",
                    }}
                  >
                    Receiver
                  </TableCell>
                  <TableCell
                    sx={{
                      border: "1px solid #ccc",
                      backgroundColor: "#005F73",
                      fontWeight: "bold",
                      color: "#fff",
                    }}
                  >
                    Docket No.
                  </TableCell>
                  <TableCell
                    sx={{
                      border: "1px solid #ccc",
                      backgroundColor: "#005F73",
                      fontWeight: "bold",
                      color: "#fff",
                    }}
                  >
                    Action Date
                  </TableCell>
                  <TableCell
                    sx={{
                      border: "1px solid #ccc",
                      backgroundColor: "#005F73",
                      fontWeight: "bold",
                      color: "#fff",
                    }}
                  >
                    Status
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {historyData.map((historyItem, index) => (
                  <TableRow key={index}>
                    <TableCell sx={{ border: "1px solid #ccc" }}>
                      {historyData.length - index}
                    </TableCell>
                    <TableCell sx={{ border: "1px solid #ccc" }}>
                      {historyItem.fileNo}
                    </TableCell>
                    <TableCell sx={{ border: "1px solid #ccc" }}>
                      {historyItem.sender || "NA"}
                    </TableCell>
                    <TableCell sx={{ border: "1px solid #ccc" }}>
                      {historyItem.receiver || "NA"}
                    </TableCell>
                    <TableCell sx={{ border: "1px solid #ccc" }}>
                      {historyItem.docketNo || "NA"}
                    </TableCell>
                    <TableCell sx={{ border: "1px solid #ccc" }}>
                      {historyItem.actionDate || "NA"}
                    </TableCell>
                    <TableCell sx={{ border: "1px solid #ccc" }}>
                      {index === 0 ? "Present" : "Sent"}{" "}
                      {/* Conditional rendering */}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DialogContent>

          <DialogActions>
            <Button
              variant="contained"
              color="error"
              onClick={() => setHistoryModalVisible(false)}
            >
              Close
            </Button>
          </DialogActions>
        </Dialog>
      </Modal>
    </div>
  );
};

export default CompleteList;
