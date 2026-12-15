import TempleteCart from '@/components/TempleteCart'
import { db } from '@/lib/db'
import { getActiveGpProfileId, withGpScope } from '@/lib/gp-context'
import React from 'react'
import { FaChartLine } from 'react-icons/fa'

const page = async () => {
    const gpProfileId = await getActiveGpProfileId();
    const techev = await db.worksDetail.count({
        where: withGpScope({
            tenderStatus: "TechnicalEvaluation",
        }, gpProfileId),
    })

    const status = {
        title: "Technical Evaluations",
        value: techev,
        icon: FaChartLine,
        change: "+3%",
        color: "text-yellow-500",
    }
    return (
        <TempleteCart stat={status} />
    )
}

export default page