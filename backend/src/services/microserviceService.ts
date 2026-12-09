import axios from "axios";
import FormData from "form-data";
import fs from "fs";

const MICROSERVICE_URL = process.env.MICROSERVICE_URL || "http://microservice:8000";

export async function sendAudioToMicroservice(
    filePath: string
) {

    const form = new FormData();

    form.append(
        "audio",
        fs.createReadStream(filePath)
    );


    const response = await axios.post(
        `${MICROSERVICE_URL}/process`,
        form,
        {
            headers: form.getHeaders()
        }
    );


    return response.data;
}