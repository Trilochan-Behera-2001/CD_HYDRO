import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography
} from '@mui/material';

const FileDetailsModal = ({ open, onClose, fileDetails }) => {
    console.log("file details ",fileDetails)
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>File Details</DialogTitle>
      <DialogContent dividers>
        <Table size="small">
          <TableBody>
            <TableRow>
              <TableCell><Typography variant="subtitle2">File Number</Typography></TableCell>
              <TableCell>{fileDetails?.fileNo || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">File Type</Typography></TableCell>
              <TableCell>{fileDetails?.fileType || '—'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">File Name</Typography></TableCell>
              <TableCell>{fileDetails?.fileName || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Subject</Typography></TableCell>
              <TableCell>{fileDetails?.subject || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Title</Typography></TableCell>
              <TableCell>{fileDetails?.title || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Client</Typography></TableCell>
              <TableCell>{fileDetails?.client || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Project</Typography></TableCell>
              <TableCell>{fileDetails?.project || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Activity</Typography></TableCell>
              <TableCell>{fileDetails?.activity || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Custodian</Typography></TableCell>
              <TableCell>{fileDetails?.custodian || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Room Number</Typography></TableCell>
              <TableCell>{fileDetails?.roomNumber || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Rack Number</Typography></TableCell>
              <TableCell>{fileDetails?.rackNumber || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Cell Number</Typography></TableCell>
              <TableCell>{fileDetails?.cellNumber || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Created By</Typography></TableCell>
              <TableCell>{fileDetails?.createdBy || 'Not Available'}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell><Typography variant="subtitle2">Created Date</Typography></TableCell>
              <TableCell>{fileDetails?.createdDate || 'Not Available'}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="error">Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default FileDetailsModal;