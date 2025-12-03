import DataTable from "react-data-table-component";

const ReusableDataTable = ({
  data,
  columns,
  selectableRows = false,
  onSelectedRowsChange,
  selectableRowSelected,
  keyField = "id",
}) => {
  const customStyles = {
    table: {
      style: {
        borderRadius: "12px",
        overflow: "hidden",
        border: "1px solid #e2e8f0",
      },
    },
    headRow: {
      style: {
        backgroundColor: "#f1f5f9", // soft slate gray
        borderBottom: "2px solid #cbd5e1",
        minHeight: "48px",
      },
    },
headCells: {
  style: {
    fontWeight: 700,
    fontSize: "14px",
    color: "#334155",
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    padding: "12px",
    textAlign: "center",
    borderRight: "1px solid #cbd5e1", 
  },
},
    rows: {
      style: {
        fontSize: "14px",
        color: "#1e293b",
        minHeight: "48px",
        backgroundColor: "#ffffff",
        "&:hover": {
          backgroundColor: "#e2f3ff !important",
          cursor: "pointer",
        },
      },
    },
 cells: {
  style: {
    padding: "12px",
    fontSize: "14px",
    fontWeight: 500,
    borderBottom: "1px solid #e2e8f0",
    borderRight: "1px solid #cbd5e1",
  },
},
  };

  return (
    <div className="rounded-xl shadow-md border border-slate-200 overflow-hidden bg-white">
      <DataTable
        columns={columns}
        data={data}
        highlightOnHover
        pointerOnHover
        striped
        responsive
        noHeader
        fixedHeader
        fixedHeaderScrollHeight="500px"
        selectableRows={selectableRows}
        keyField={keyField}
        onSelectedRowsChange={onSelectedRowsChange}
        selectableRowSelected={selectableRowSelected}
        customStyles={customStyles}
      />
    </div>
  );
};

export default ReusableDataTable;
