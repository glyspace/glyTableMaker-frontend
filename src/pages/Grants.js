import PropTypes from "prop-types";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { useState } from "react";
import { Row, Col, Button, Table, Modal } from "react-bootstrap";
import { AddGrant } from "./AddGrant";
import { Loading } from "../components/Loading";
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { Tooltip } from "@mui/material";
import { Link } from "react-router-dom";

const Grants = props => {
  const [showLoading, setShowLoading] = useState(false);
  const [showModal, setShowModal] = useState();

  const getGrantModal = () => {
    return (
      <>
        <Modal
          size="lg"
          aria-labelledby="contained-modal-title-vcenter"
          centered
          show={showModal}
          backdrop="static"
          keyboard={false}
          onHide={() => {
            setShowModal(false);
          }}
        >
          <Modal.Header closeButton>
            <div style={{ display: 'block' }}> 
              <h4 className="modal-title">Add Grant</h4>
              <p className="mb-0 text-muted">Enter the funding organization and at least one of grant number or grant title.</p>
            </div>
          </Modal.Header>
          <Modal.Body>
            <AddGrant
              addGrant={props.addGrant}
              setShowModal={setShowModal}
            />
          </Modal.Body>
          <Modal.Footer></Modal.Footer>
        </Modal>
      </>
    );
  };

  const getGrantTable = () => {
    return (
      <>
        {props.grants &&
          props.grants.map((grant, grantIndex) => {
            return (
              <Table hover key={grantIndex} style={{ border: "none", tableLayout: props.fromPublicDatasetPage ? "auto" : "fixed" }}>
                {!props.fromPublicDatasetPage && (
                   <colgroup>
                    <col />
                    <col style={{ width: "60px" }} />
                  </colgroup>
                )}
                <tbody style={{ border: "none" }}>
                  <tr style={{ border: "none" }} key={grantIndex}>
                    {props.fromPublicDatasetPage
                      ? grantsPublicTable(grant, grantIndex)
                      : grantsTable(grant, grantIndex)}
                  </tr>
                </tbody>
              </Table>
            );
          })}
      </>
    );
  };

  const grantsTable = (grant, grantIndex) => {
    return (
      <>
        <td key={grantIndex} style={{ border: "none" }}>
          <div>
            <h5>
              {grant.url ? 
              <a href={grant.url} target={"_blank"} rel="noopener noreferrer">
                <strong>{grant.title}</strong>
                <OpenInNewIcon sx={{ fontSize: '0.9em', ml: 0.5, verticalAlign: 'middle' }}/>
              </a> : <strong>{grant.title}</strong>
            }
            </h5>
          </div>

          <div>
            <Row>
              <Col md={3}>{grant.fundingOrganization}</Col>
              <Col>
              {grant.title === "" && grant.url ? 
              <a href={grant.url} target={"_blank"} rel="noopener noreferrer"><strong>{grant.identifier}</strong>
              <OpenInNewIcon sx={{ fontSize: '0.9em', ml: 0.5, verticalAlign: 'middle' }}/>
              </a> :
              <strong>{grant.identifier}</strong>
              }</Col>
            </Row>
          </div>
        </td>

        <td className="text-right" style={{ border: "none", textAlign: "right" }}>
          <Tooltip
                disableTouchListener
                interactive
                arrow
                placement={"bottom-start"}
                classes={{ tooltip: "gg-tooltip" }}
                title={<>Delete grant</>}
              >
            <Link>
              <FontAwesomeIcon
                icon={["far", "trash-alt"]}
                size="lg"
                title="Delete"
                className="caution-color tbl-icon-btn"
                onClick={() => props.delete(grant.id)}
              />
            </Link>
          </Tooltip>
        </td>
      </>
    );
  };

  const grantsPublicTable = (grant, grantIndex) => {
    return (
      <>
        <div>
          <Row>
            <Col md={3}>
            {grant.url ? 
              <a href={grant.url} target={"_blank"} rel="noopener noreferrer">
                <strong>{grant.title}</strong>
                <OpenInNewIcon sx={{ fontSize: '0.9em', ml: 0.5, verticalAlign: 'middle' }}/>
              </a> : <strong>{grant.title}</strong>
            }
            </Col>
          </Row>
        </div>

        <div>
          <Row>
            <Row>
              <Col md={3}>{grant.fundingOrganization}</Col>
              <Col>
              {grant.title === "" && grant.url ? 
              <a href={grant.url} target={"_blank"} rel="noopener noreferrer"><strong>{grant.identifier}</strong>
              <OpenInNewIcon sx={{ fontSize: '0.9em', ml: 0.5, verticalAlign: 'middle' }}/>
              </a> :
              <strong>{grant.identifier}</strong>
              }</Col>
            </Row>
          </Row>
        </div>
      </>
    );
  };

  return (
    <>
      {!props.fromPublicDatasetPage && (
        <>
          <div className="text-center mt-2 mb-4">
            <Button
              className="gg-btn-blue"
              onClick={() => {
                setShowModal(true);
              }}
            >
              Add Grant
            </Button>
          </div>
          {showModal && getGrantModal()}
        </>
      )}

      {getGrantTable()}

      {showLoading ? <Loading show={showLoading} /> : ""}
    </>
  );
};

Grants.propTypes = {
  deleteWsCall: PropTypes.string,
  fromPublicDatasetPage: PropTypes.bool,
  grants: PropTypes.array,
  delete: PropTypes.func,
  addGrant: PropTypes.func,
};

export { Grants };
