import React, { useEffect, useMemo, useState } from "react";
import { Button, Col, Row } from "react-bootstrap";
import { Box, IconButton, ListItemText, MenuItem, Select, Slider, Tooltip } from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { FormLabel } from "./FormControls";
import CompositionFormatDialog from "./CompositionFormatDialog";
import compositionMarks from "../data/compositiontype.json";
import { getAuthorizationHeader, getJson, postJson } from "../utils/api";
import { axiosError } from "../utils/axiosError";

// the positions of the composition type slider (same order as ../data/compositiontype.json)
export const COMPOSITION_KINDS = ["BASE", "GLYGEN", "DEFINED"];

/**
 * Composition format (the user's own and the system formats) and composition type (Base / GlyGen / Defined)
 * for the compositions that are read from a file. Same controls as "Add Glycans by Composition" (Glycan.js).
 *
 *   formatId / setFormatId                 the selected composition format (id), null until the formats are loaded
 *   compositionType / setCompositionType   BASE, GLYGEN or DEFINED
 */
const CompositionFormatPicker = ({ formatId, setFormatId, compositionType, setCompositionType, setAlertDialogInput }) => {
    const [formats, setFormats] = useState([]);
    const [viewFormatId, setViewFormatId] = useState(null);

    useEffect(() => {
        getJson("api/data/getcompositionformats", getAuthorizationHeader())
            .then(({ data }) => {
                const list = data.data || [];
                setFormats(list);
                if (list.length > 0) setFormatId((current) => current || list[0].id);
            })
            .catch((error) => axiosError(error, null, setAlertDialogInput));
        // the composition type the user saved as the default (the same setting the other composition pages use)
        getJson("api/setting/getsettings", getAuthorizationHeader())
            .then(({ data }) => {
                (data.data || []).forEach((setting) => {
                    if (setting.name && setting.name.toLowerCase() === "compositiontype" && COMPOSITION_KINDS.includes(setting.value)) {
                        setCompositionType(setting.value);
                    }
                });
            })
            .catch((error) => axiosError(error, null, setAlertDialogInput));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const selected = useMemo(() => formats.find((f) => f.id === formatId), [formats, formatId]);
    const index = Math.max(0, COMPOSITION_KINDS.indexOf(compositionType));

    const saveAsDefault = () =>
        postJson("api/setting/updatesetting", { name: "compositionType", value: compositionType }, getAuthorizationHeader()).catch(
            (error) => axiosError(error, null, setAlertDialogInput)
        );

    return (
        <>
            <FormLabel label="Composition format" className="required-asterik" />
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "30px" }}>
                <Select
                    fullWidth
                    size="small"
                    value={selected ? selected.id : ""}
                    onChange={(e) => setFormatId(e.target.value)}
                    renderValue={() => (selected ? selected.name : "")}
                    inputProps={{ "aria-label": "Composition format" }}
                    MenuProps={{ PaperProps: { sx: { maxWidth: 700 } } }}
                >
                    {formats.map((f) => (
                        <MenuItem key={f.id} value={f.id} sx={{ whiteSpace: "normal" }}>
                            <ListItemText
                                primary={f.name}
                                secondary={f.description || undefined}
                                secondaryTypographyProps={{ sx: { whiteSpace: "normal" } }}
                            />
                        </MenuItem>
                    ))}
                </Select>
                <Tooltip title="View the details of this format">
                    <span>
                        <IconButton
                            aria-label="View composition format details"
                            disabled={!selected}
                            onClick={() => setViewFormatId(selected.id)}
                        >
                            <VisibilityIcon />
                        </IconButton>
                    </span>
                </Tooltip>
            </div>

            <div style={{ marginBottom: "30px" }}>
                <FormLabel label="Composition Type" />
                <Row>
                    <Col xs={12} md={8}>
                        <Box sx={{ px: 4 }}>
                            <Slider
                                aria-label="Composition Type"
                                value={index}
                                valueLabelDisplay="off"
                                step={1}
                                min={0}
                                max={2}
                                marks={compositionMarks}
                                onChange={(event, newValue) => setCompositionType(COMPOSITION_KINDS[newValue])}
                                sx={{ "& .MuiSlider-mark": { width: 10, height: 10, backgroundColor: "#1976d2" } }}
                            />
                        </Box>
                    </Col>
                    <Col xs={12} md={4} style={{ display: "flex", justifyContent: "flex-end" }}>
                        <Tooltip title="Save composition type selection as default">
                            <Button className="gg-btn-outline-reg" onClick={saveAsDefault}>
                                Save as default
                            </Button>
                        </Tooltip>
                    </Col>
                </Row>
                {compositionMarks[index] && compositionMarks[index].description && <h6>{compositionMarks[index].description}</h6>}
            </div>

            {viewFormatId !== null && (
                <CompositionFormatDialog
                    mode="view"
                    formatId={viewFormatId}
                    existingFormats={formats}
                    setAlertDialogInput={setAlertDialogInput}
                    onClose={() => setViewFormatId(null)}
                    onSaved={() => setViewFormatId(null)}
                />
            )}
        </>
    );
};

export default CompositionFormatPicker;
